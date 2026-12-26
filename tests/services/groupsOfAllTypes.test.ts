import { testSession, withPrismaLog } from 'tests/utils'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { classOperations } from '@/services/groups/classes/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'
import { revueSubGroupOperations } from '@/services/groups/revueSubGroups/operations'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { describe, expect, test } from '@jest/globals'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { GroupType, Permission } from '@/prisma-generated-pn-types'
import type { ExpandedGroupsOfAllTypes } from '@/services/groups/types'

const usePermissions = [
    'CLASS_USE', 'COMMITTEE_USE', 'INTEREST_GROUP_USE', 'MANUAL_GROUP_USE',
    'OMEGA_MEMBERSHIP_GROUP_USE', 'STUDY_PROGRAMME_USE',
] satisfies Permission[]
const reader = testSession({ permissions: usePermissions })
const groupAdmin = testSession({ permissions: ['MANUAL_GROUP_ADMIN', 'INTEREST_GROUP_ADMIN'] })
const manualGroupReader = testSession({ permissions: ['MANUAL_GROUP_USE'] })

const ownReads = {
    CLASS: classOperations.readExpanded,
    COMMITTEE: committeeOperations.readExpanded,
    INTEREST_GROUP: interestGroupOperations.readExpanded,
    MANUAL_GROUP: manualGroupOperations.readExpanded,
    OMEGA_MEMBERSHIP_GROUP: omegaMembershipGroupOperations.readExpanded,
    STUDY_PROGRAMME: studyProgrammeOperations.readExpanded,
    REVUE_SUB_GROUP: revueSubGroupOperations.readExpanded,
} satisfies Record<GroupType, unknown>

const readAll = () => readExpandedOfAllTypes({ session: reader })

describe('the groups of every type', () => {
    test('are read in as many statements however many groups there are', async () => {
        const before = await withPrismaLog(readAll)

        for (const number of [1, 2, 3]) {
            await manualGroupOperations.create({
                data: { name: `Gruppe ${number}`, shortName: `gruppe-${number}` },
                session: groupAdmin,
            })
            await interestGroupOperations.create({ data: { name: `Interesse ${number}` }, session: groupAdmin })
        }
        const after = await withPrismaLog(readAll)
        const groups = Object.values(after.result).flatMap(ofType => ofType ?? [])

        expect(groups.map(group => group.name)).toEqual(expect.arrayContaining(['Gruppe 3', 'Interesse 3']))
        expect(after.log).toHaveLength(before.log.length)
        expect(after.log.length).toBeLessThan(groups.length)
    })

    test('come as the own read of each type gives them, in its order', async () => {
        const ofEachType = await Promise.all(Object.entries(ownReads).map(async ([type, readExpanded]) => (
            [type, await readExpanded({ session: reader })]
        )))

        expect(await readAll()).toEqual(Object.fromEntries(ofEachType))
    })

    test('are given of the types whose own read lets the session in, and no other', async () => {
        const typesGivenTo = async (session: SessionMaybeUser) => typesIn(await readExpandedOfAllTypes({ session }))
        const typesLettingIn = async (session: SessionMaybeUser) => {
            const letIn = await Promise.all(Object.entries(ownReads).map(([type, readExpanded]) => (
                readExpanded({ session }).then(() => [type], () => [])
            )))
            return letIn.flat()
        }

        expect(await typesGivenTo(Session.empty())).toEqual(['REVUE_SUB_GROUP'])
        expect(await typesGivenTo(manualGroupReader)).toEqual(['MANUAL_GROUP', 'REVUE_SUB_GROUP'])
        expect(await typesGivenTo(reader)).toEqual(Object.keys(ownReads))
        for (const permission of usePermissions) {
            const session = testSession({ permissions: [permission] })
            expect(await typesGivenTo(session)).toEqual(await typesLettingIn(session))
        }
    })

    test('are given of every type to an internal call', async () => {
        expect(typesIn(await readExpandedOfAllTypes.internalCall({}))).toEqual(Object.keys(ownReads))
    })

    test('are read of no type the session may not read, so a broken group of one stands in the way of none', async () => {
        const { order } = await prisma.omegaOrder.findFirstOrThrow()
        const committeeWithoutItsRow = await prisma.group.create({ data: { groupType: 'COMMITTEE', order } })

        await expect(readAll()).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        await expect(readExpandedOfAllTypes({ session: manualGroupReader })).resolves
            .toMatchObject({ COMMITTEE: null, MANUAL_GROUP: expect.any(Array) })
        await prisma.group.delete({ where: { id: committeeWithoutItsRow.id } })
    })
})

function typesIn(groups: ExpandedGroupsOfAllTypes) {
    return Object.entries(groups).filter(([, ofType]) => ofType !== null).map(([type]) => type)
}
