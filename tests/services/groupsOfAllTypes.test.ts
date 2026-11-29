import { Session } from '@/auth/session/Session'
import logger from '@/lib/logger'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { classOperations } from '@/services/groups/classes/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'
import { revueSubGroupOperations } from '@/services/groups/revueSubGroups/operations'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { describe, expect, jest, test } from '@jest/globals'
import type { GroupType } from '@/prisma-generated-pn-types'

const reader = Session.fromJsObject({
    user: null,
    memberships: [],
    permissions: [
        'CLASS_USE', 'COMMITTEE_USE', 'INTEREST_GROUP_USE', 'MANUAL_GROUP_USE',
        'OMEGA_MEMBERSHIP_GROUP_USE', 'STUDY_PROGRAMME_USE',
    ],
})
const readAll = { params: { groupTypes: groupTypesReadBy(reader) }, session: reader }
const groupAdmin = Session.fromJsObject({
    user: null,
    memberships: [],
    permissions: ['MANUAL_GROUP_ADMIN', 'INTEREST_GROUP_ADMIN'],
})
const ownReads = {
    CLASS: classOperations.readExpanded,
    COMMITTEE: committeeOperations.readExpanded,
    INTEREST_GROUP: interestGroupOperations.readExpanded,
    MANUAL_GROUP: manualGroupOperations.readExpanded,
    OMEGA_MEMBERSHIP_GROUP: omegaMembershipGroupOperations.readExpanded,
    STUDY_PROGRAMME: studyProgrammeOperations.readExpanded,
    REVUE_SUB_GROUP: revueSubGroupOperations.readExpanded,
} satisfies Record<GroupType, unknown>

describe('the groups of every type', () => {
    test('are read in as many statements however many groups there are', async () => {
        const statementsBefore = await statementsOf(() => readExpandedOfAllTypes(readAll))

        for (const number of [1, 2, 3]) {
            await manualGroupOperations.create({
                data: { name: `Gruppe ${number}`, shortName: `gruppe-${number}` },
                session: groupAdmin,
            })
            await interestGroupOperations.create({ data: { name: `Interesse ${number}` }, session: groupAdmin })
        }
        const groups = Object.values(await readExpandedOfAllTypes(readAll)).flatMap(ofType => ofType ?? [])
        const statementsAfter = await statementsOf(() => readExpandedOfAllTypes(readAll))

        expect(groups.map(group => group.name)).toEqual(expect.arrayContaining(['Gruppe 3', 'Interesse 3']))
        expect(statementsAfter).toBe(statementsBefore)
        expect(statementsAfter).toBeLessThan(groups.length)
    })

    test('come as the own read of each type gives them, in its order', async () => {
        const ofEachType = await Promise.all(Object.entries(ownReads).map(async ([type, readExpanded]) => (
            [type, await readExpanded({ session: reader })]
        )))

        expect(await readExpandedOfAllTypes(readAll)).toEqual(Object.fromEntries(ofEachType))
    })

    test('are given only of the types the session may read', async () => {
        const session = Session.fromJsObject({ user: null, memberships: [], permissions: ['MANUAL_GROUP_USE'] })
        const groups = await readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) }, session })

        expect(Object.entries(groups).filter(([, ofType]) => ofType !== null).map(([type]) => type))
            .toEqual(['MANUAL_GROUP', 'REVUE_SUB_GROUP'])
    })

    test('are refused for a type the session may not read', async () => {
        const session = Session.fromJsObject({ user: null, memberships: [], permissions: ['MANUAL_GROUP_USE'] })

        await expect(readExpandedOfAllTypes({ params: { groupTypes: ['MANUAL_GROUP', 'COMMITTEE'] }, session }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
    })
})

/** The statements of a read in Prisma's query log, which the client writes to the logger as `Prisma`. */
async function statementsOf(read: () => Promise<unknown>) {
    const spies = [jest.spyOn(logger, 'silly'), jest.spyOn(logger, 'debug')]
    try {
        await read()
        return spies.flatMap(spy => spy.mock.calls).filter(([message]) => Object.is(message, 'Prisma')).length
    } finally {
        spies.forEach(spy => spy.mockRestore())
    }
}
