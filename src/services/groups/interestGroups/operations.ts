import '@ow-server-only'
import { interestGroupContract } from './contract'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { groupOperations } from '@/services/groups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { withPartIds } from '@/cms/articleSections/withPartIds'
import { withSectionRelations } from '@/cms/articleSections/withSectionRelations'
import { defineOperation } from '@/services/serviceOperation'
import {
    implementGroupType,
    implementManualMigrationPerGroup,
    implementMemberManagement,
} from '@/services/groups/implementGroupType'
import { GroupType } from '@/prisma-generated-pn-types'
import { implementSpecialCmsParagraphs } from '@/cms/paragraphs/implement'
import { implementArticleSectionOperations } from '@/cms/articleSections/implement'
import { implementSearchOperation } from '@/services/search/implement'
import { omegaLinks } from '@/app/(omegaweb)/links'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

const commonGroupOperations = implementGroupType(interestGroupContract.groupType, GroupType.INTEREST_GROUP)

const memberManagement = implementMemberManagement(interestGroupContract.members, GroupType.INTEREST_GROUP)

const migration = implementManualMigrationPerGroup(interestGroupContract.migration, GroupType.INTEREST_GROUP)

const articleSection = implementArticleSectionOperations(interestGroupContract.articleSection, {
    authorizerData: ({ implementationParams, prisma }) => readGroupOfInterestGroup(
        prisma,
        implementationParams.interestGroupId,
    ),
    ownedSections: async ({ prisma, implementationParams }) => {
        const interestGroup = await prisma8Of(prisma).orm.public.InterestGroup
            .whereUnique({ id: implementationParams.interestGroupId })
            .select('id')
            .include('articleSection', section => section.with(withPartIds))
            .firstOrThrow()
        return [linked('InterestGroup', interestGroup).articleSection]
    },
})

export const interestGroupOperations = {
    readExpanded: commonGroupOperations.readExpanded,
    readMembers: commonGroupOperations.readMembers,
    readMembershipsOfUser: commonGroupOperations.readMembershipsOfUser,
    addMembers: memberManagement.addMembers,
    removeMembers: memberManagement.removeMembers,
    setMemberAdmin: memberManagement.setMemberAdmin,
    setMemberTitle: memberManagement.setMemberTitle,
    destroyMembership: memberManagement.destroyMembership,
    migrateGroup: migration.migrateGroup,
    pension: migration.pension,
    create: defineOperation(interestGroupContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const { order } = await omegaOrderOperations.readCurrent.internalCall({})

            const createdSection = await articleSection.internal.create.internalCall({ data: {}, prisma })
            return await prisma8Of(prisma).orm.public.InterestGroup.create({
                ...data,
                articleSectionId: createdSection.id,
                group: group => group.create({ groupType: 'INTEREST_GROUP', order }),
            })
        }
    }),

    readMany: defineOperation(interestGroupContract.readMany, {
        read: true,
        operation: async ({ prisma }) => {
            const interestGroups = await expandedInterestGroups(prisma)
                .orderBy([({ name }) => name.asc(), ({ id }) => id.asc()])
                .all()
            return interestGroups.map(interestGroup => linked('InterestGroup', interestGroup))
        },
    }),

    search: implementSearchOperation(interestGroupContract.search, {
        find: async ({ prisma, query, take }) => {
            const rows = await prisma8Of(prisma).orm.public.InterestGroup
                .where(({ name }) => name.ilike(`%${query}%`))
                .select('id', 'name')
                .include('group', group => group.select('pensioned'))
                .orderBy(({ name }) => name.asc())
                .all()
            // Every match is read before the first are taken, since Prisma 8 orders by no boolean.
            return rows
                .map(row => linked('InterestGroup', row))
                .toSorted((one, other) => Number(one.group.pensioned) - Number(other.group.pensioned))
                .slice(0, take)
        },
        toSearchResult: interestGroup => ({
            key: `interest-group-${interestGroup.id}`,
            href: omegaLinks.interestGroup(interestGroup),
            label: interestGroup.name,
            sublabel: interestGroup.group.pensioned ? 'Pensjonert' : undefined,
            image: null,
        }),
    }),

    read: defineOperation(interestGroupContract.read, {
        read: true,
        operation: async ({ prisma, params: { id } }) => linked(
            'InterestGroup',
            await expandedInterestGroups(prisma).whereUnique({ id }).firstOrThrow()
        ),
    }),

    update: defineOperation(interestGroupContract.update, {
        read: false,
        authorizerData: ({ prisma, params }) => readGroupOfInterestGroup(prisma, params.id),
        operation: ({ prisma, params: { id }, data }) => orNotFound(
            prisma8Of(prisma).orm.public.InterestGroup.whereUnique({ id }).updateFirst(data)
        ),
    }),

    destroy: defineOperation(interestGroupContract.destroy, {
        read: false,
        authorizerData: async ({ prisma, params }) => ({
            pensioned: await isInterestGroupPensioned(prisma, params.id),
        }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params: { id } }) => {
            const interestGroup = await orNotFound(prisma8Of(prisma).orm.public.InterestGroup
                .whereUnique({ id })
                .select('articleSectionId', 'groupId')
                .deleteFirst())
            // The section's image, paragraph and link go with it.
            await articleSection.internal.destroy.internalCall({
                prisma,
                params: { articleSectionId: interestGroup.articleSectionId },
            })
            await groupOperations.destroy.internalCall({
                prisma,
                params: { groupId: interestGroup.groupId },
            })
        }
    }),

    generalInfo: implementSpecialCmsParagraphs(interestGroupContract.cmsParagraphs, {
        specials: ['INTEREST_GROUP_GENERAL_INFO'],
    }),

    articleSection,
} as const

function expandedInterestGroups(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.InterestGroup
        .include('articleSection', section => section.with(withSectionRelations))
        .include('group', group => group.select('pensioned'))
}

/** The group behind an interest group, for its authorizers. */
async function readGroupOfInterestGroup(prisma: PrismaPossibleTransaction<false>, id: number) {
    const { group } = linked('InterestGroup', await prisma8Of(prisma).orm.public.InterestGroup
        .whereUnique({ id })
        .select('id')
        .include('group', groupOfInterestGroup => groupOfInterestGroup.select('id', 'pensioned'))
        .firstOrThrow())
    return { groupId: group.id, pensioned: group.pensioned }
}

/**
 * For an authorizer that needs no group: one that does not exist is not pensioned, so its operation says it is not found.
 */
async function isInterestGroupPensioned(prisma: PrismaPossibleTransaction<false>, id: number) {
    const interestGroup = await prisma8Of(prisma).orm.public.InterestGroup
        .whereUnique({ id })
        .select('id')
        .include('group', group => group.select('pensioned'))
        .first()
    return interestGroup ? linked('InterestGroup', interestGroup).group.pensioned : false
}
