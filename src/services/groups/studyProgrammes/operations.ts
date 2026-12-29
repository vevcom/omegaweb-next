import '@ow-server-only'
import { studyProgrammeContract } from './contract'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { groupOperations } from '@/services/groups/operations'
import {
    implementGroupType,
    implementMemberManagement,
    implementStraightAwayMigration,
} from '@/services/groups/implementGroupType'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { GroupType } from '@/prisma-generated-pn-types'
import type { StudyProgramme } from '@/prisma-generated-pn-types'
import type { z } from 'zod'

const commonGroupOperations = implementGroupType(studyProgrammeContract.groupType, GroupType.STUDY_PROGRAMME)

/**
 * Study programme membership follows what Feide reports about a user - see `updateUserStudyProgrammes` -
 * and these are for the exceptions a study programme admin, or an admin of the programme itself, makes by hand.
 */
const memberManagement = implementMemberManagement(studyProgrammeContract.members, GroupType.STUDY_PROGRAMME)

const migration = implementStraightAwayMigration(studyProgrammeContract.migration, GroupType.STUDY_PROGRAMME)

const create = defineOperation(studyProgrammeContract.create, {
    read: false,
    operation: async ({ prisma, data }) => {
        const { order } = await omegaOrderOperations.readCurrent.internalCall({})

        return await createWithGroup(prisma, data, order)
    }
})

/**
 * Creates the study programmes (identified by code) that do not exist yet and returns all the given
 * ones as they are stored. Used when Feide tells us which programmes a user belongs to.
 */
const upsertMany = defineOperation(studyProgrammeContract.upsertMany, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, data }) => {
        if (data.studyProgrammes.length === 0) return []

        const studyProgrammes: StudyProgramme[] = await prisma8Of(prisma).orm.public.StudyProgramme
            .where(({ code }) => code.in(data.studyProgrammes.map(studyProgramme => studyProgramme.code)))
            .all()

        const existingCodes = new Set(studyProgrammes.map(studyProgramme => studyProgramme.code))
        const missing = data.studyProgrammes.filter(
            studyProgramme => !existingCodes.has(studyProgramme.code)
        )

        if (missing.length === 0) return studyProgrammes

        const { order } = await omegaOrderOperations.readCurrent.internalCall({})

        for (const studyProgramme of missing) {
            studyProgrammes.push(await createWithGroup(prisma, studyProgramme, order))
        }

        return studyProgrammes
    }
})

const readMany = defineOperation(studyProgrammeContract.readMany, {
    read: true,
    operation: async ({ prisma }) => await prisma8Of(prisma).orm.public.StudyProgramme.all()
})

const read = defineOperation(studyProgrammeContract.read, {
    read: true,
    operation: ({ prisma, params: { id } }) => prisma8Of(prisma).orm.public.StudyProgramme
        .whereUnique({ id })
        .firstOrThrow()
})

const update = defineOperation(studyProgrammeContract.update, {
    read: false,
    operation: ({ prisma, params: { id }, data }) => orNotFound(
        prisma8Of(prisma).orm.public.StudyProgramme.whereUnique({ id }).updateFirst(data)
    )
})

const destroy = defineOperation(studyProgrammeContract.destroy, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params: { id } }) => {
        const studyProgramme = await orNotFound(
            prisma8Of(prisma).orm.public.StudyProgramme.whereUnique({ id }).deleteFirst()
        )
        await groupOperations.destroy.internalCall({
            prisma,
            params: { groupId: studyProgramme.groupId },
        })
        return studyProgramme
    }
})

/**
 * The study programmes Feide has already reported for this user at some point.
 *
 * A programme is only added to a user the first time Feide mentions it. Without that record, a
 * membership someone removed by hand would be put straight back at the user's next login - Feide
 * keeps reporting the programme whether we act on it or not.
 */
const readFeideReturnedForUser = defineOperation(studyProgrammeContract.readFeideReturnedForUser, {
    read: true,
    operation: async ({ prisma, params }) => await prisma8Of(prisma).orm.public.StudyProgramme
        .where(({ usersFeideHasAlreadyReturnedItFor }) => usersFeideHasAlreadyReturnedItFor.some({ id: params.userId }))
        .select('id')
        .all()
})

/**
 * Notes that Feide has now reported these programmes for the user, so that they are not acted on
 * again. Recording one that is already recorded changes nothing.
 */
const recordFeideReturnedForUser = defineOperation(studyProgrammeContract.recordFeideReturnedForUser, {
    read: false,
    operation: ({ prisma, params, data }) => orNotFound(prisma8Of(prisma).orm.public.User
        .whereUnique({ id: params.userId })
        .select('id')
        .updateFirst({
            studyProgrammesFeideHasAlreadyReturned: returned => returned.connect(
                data.studyProgrammeIds.map(id => ({ id }))
            ),
        }))
})

export const studyProgrammeOperations = {
    create,
    upsertMany,
    readFeideReturnedForUser,
    recordFeideReturnedForUser,
    read,
    readMany,
    update,
    destroy,
    readExpanded: commonGroupOperations.readExpanded,
    readMembers: commonGroupOperations.readMembers,
    readMembershipsOfUser: commonGroupOperations.readMembershipsOfUser,
    addMembers: memberManagement.addMembers,
    removeMembers: memberManagement.removeMembers,
    setMemberAdmin: memberManagement.setMemberAdmin,
    setMemberTitle: memberManagement.setMemberTitle,
    destroyMembership: memberManagement.destroyMembership,
    migrateGroups: migration.migrateGroups,
} as const

async function createWithGroup(
    prisma: PrismaPossibleTransaction<false>,
    data: z.output<typeof studyProgrammeContract.create.data>,
    order: number,
) {
    return await prisma8Of(prisma).orm.public.StudyProgramme.create({
        ...data,
        group: group => group.create({ groupType: GroupType.STUDY_PROGRAMME, order }),
    })
}
