import { testSession, withPrismaLog } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { classOperations } from '@/services/groups/classes/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'
import { revueSubGroupOperations } from '@/services/groups/revueSubGroups/operations'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { describe, expect, test } from '@jest/globals'
import type { GroupType } from '@/prisma-generated-pn-types'

const reader = testSession({
    permissions: [
        'CLASS_USE', 'COMMITTEE_USE', 'INTEREST_GROUP_USE', 'MANUAL_GROUP_USE',
        'OMEGA_MEMBERSHIP_GROUP_USE', 'STUDY_PROGRAMME_USE',
    ],
})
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

const readAll = () => readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(reader) }, session: reader })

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

    test('are given only of the types the session may read', async () => {
        const groups = await readExpandedOfAllTypes({
            params: { groupTypes: groupTypesReadBy(manualGroupReader) },
            session: manualGroupReader,
        })

        expect(Object.entries(groups).filter(([, ofType]) => ofType !== null).map(([type]) => type))
            .toEqual(['MANUAL_GROUP', 'REVUE_SUB_GROUP'])
    })

    test('are read only of the types asked for, so a broken group of another type stands in the way of none', async () => {
        const { order } = await prisma.omegaOrder.findFirstOrThrow()
        const committeeWithoutItsRow = await prisma.group.create({ data: { groupType: 'COMMITTEE', order } })

        await expect(readAll()).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        await expect(readExpandedOfAllTypes({
            params: { groupTypes: groupTypesReadBy(manualGroupReader) },
            session: manualGroupReader,
        })).resolves.toMatchObject({ COMMITTEE: null, MANUAL_GROUP: expect.any(Array) })
        await prisma.group.delete({ where: { id: committeeWithoutItsRow.id } })
    })

    test('are refused for a type the session may not read', async () => {
        await expect(readExpandedOfAllTypes({
            params: { groupTypes: ['MANUAL_GROUP', 'COMMITTEE'] },
            session: manualGroupReader,
        })).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
    })
})
