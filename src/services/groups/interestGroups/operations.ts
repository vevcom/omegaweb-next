import '@ow-server-only'
import { interestGroupContract } from './contract'
import { interestGroupAuth } from './auth'
import { interestGroupSchemas } from './schemas'
import { groupOperations } from '@/services/groups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { articleSectionsRelationsIncluder } from '@/services/cms/articleSections/constants'
import { defineOperation } from '@/services/serviceOperation'
import {
    implementGroupType,
    implementManualMigrationPerGroup,
    implementSimpleAddRemoveMembersOperation,
    ruleDataOfGroup,
    ruleDataOfPensionableGroup,
    ruleDataOfUser,
} from '@/services/groups/implementGroupType'
import { GroupType } from '@/prisma-generated-pn-types'
import { implementSpecialCmsParagraphs } from '@/cms/paragraphs/implement'
import { implementArticleSectionOperations } from '@/cms/articleSections/implement'
import { implementSearchOperation } from '@/services/search/implement'
import { omegaLinks } from '@/app/(omegaweb)/links'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

const commonGroupOperations = implementGroupType(interestGroupContract.groupType, {
    type: GroupType.INTEREST_GROUP,
    ruleData: {
        readExpanded: {},
        readMembers: ruleDataOfGroup,
        readMembershipsOfUser: ruleDataOfUser,
    },
})

const memberManagement = implementSimpleAddRemoveMembersOperation({
    type: GroupType.INTEREST_GROUP,
    auth: {
        addMembers: group => interestGroupAuth.addMembers.data(group),
        removeMembers: group => interestGroupAuth.removeMembers.data(group),
        setMemberAdmin: group => interestGroupAuth.setMemberAdmin.data(group),
        setMemberTitle: group => interestGroupAuth.setMemberTitle.data(group),
        destroyMembership: group => interestGroupAuth.destroyMembership.data(group),
    },
})

const migration = implementManualMigrationPerGroup(interestGroupContract.migration, {
    type: GroupType.INTEREST_GROUP,
    ruleData: {
        migrateGroup: ruleDataOfPensionableGroup,
        pension: {},
    },
})

const articleSection = implementArticleSectionOperations(interestGroupContract.articleSection, {
    ruleData: ({ implementationParams, prisma }) => readGroupOfInterestGroup(prisma, implementationParams.interestGroupId),
    ownedSections: ({ prisma, implementationParams }) =>
        prisma.interestGroup.findUniqueOrThrow({
            where: { id: implementationParams.interestGroupId },
            include: {
                articleSection: {
                    include: {
                        cmsImage: true,
                        cmsParagraph: true,
                        cmsLink: true
                    }
                }
            }
        }).then(interestGroup => [interestGroup.articleSection]),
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
    create: defineOperation({
        dataSchema: interestGroupSchemas.data.create,
        authorizer: () => interestGroupAuth.create,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const { order } = await omegaOrderOperations.readCurrent({ bypassAuth: true })

            const createdSection = await articleSection.internal.create.internalCall({ data: {}, prisma })
            return await prisma.interestGroup.create({
                data: {
                    ...data,
                    articleSection: {
                        connect: { id: createdSection.id },
                    },
                    group: {
                        create: {
                            groupType: 'INTEREST_GROUP',
                            order,
                        }
                    }
                }
            })
        }
    }),

    readMany: defineOperation({
        authorizer: () => interestGroupAuth.readMany,
        operation: ({ prisma }) => prisma.interestGroup.findMany({
            include: {
                articleSection: {
                    include: articleSectionsRelationsIncluder,
                },
                group: { select: { pensioned: true } },
            },
            orderBy: [
                { name: 'asc' },
                { id: 'asc' },
            ]
        })
    }),

    search: implementSearchOperation(interestGroupContract.search, {
        find: ({ prisma, query, take }) => prisma.interestGroup.findMany({
            take,
            where: { name: { contains: query, mode: 'insensitive' } },
            select: {
                id: true,
                name: true,
                group: { select: { pensioned: true } },
            },
            orderBy: [{ group: { pensioned: 'asc' } }, { name: 'asc' }],
        }),
        toSearchResult: interestGroup => ({
            key: `interest-group-${interestGroup.id}`,
            href: omegaLinks.interestGroup(interestGroup),
            label: interestGroup.name,
            sublabel: interestGroup.group.pensioned ? 'Pensjonert' : undefined,
            image: null,
        }),
    }),

    read: defineOperation({
        paramsSchema: interestGroupSchemas.params.read,
        authorizer: () => interestGroupAuth.read,
        operation: async ({ prisma, params: { id } }) => await prisma.interestGroup.findUniqueOrThrow({
            where: {
                id,
            },
            include: {
                articleSection: {
                    include: articleSectionsRelationsIncluder,
                },
                group: { select: { pensioned: true } },
            }
        })
    }),

    update: defineOperation({
        paramsSchema: interestGroupSchemas.params.update,
        dataSchema: interestGroupSchemas.data.update,
        authorizer: async ({ prisma, params }) => interestGroupAuth.update.data(
            await readGroupOfInterestGroup(prisma, params.id),
        ),
        operation: ({ prisma, params: { id }, data }) => prisma.interestGroup.update({
            where: { id },
            data,
        }),
    }),

    destroy: defineOperation({
        paramsSchema: interestGroupSchemas.params.destroy,
        authorizer: async ({ prisma, params }) => interestGroupAuth.destroy.data({
            pensioned: await isInterestGroupPensioned(prisma, params.id),
        }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params: { id } }) => {
            const interestGroup = await prisma.interestGroup.delete({
                where: { id }
            })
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

/** The group behind an interest group, for its rules. */
async function readGroupOfInterestGroup(prisma: PrismaPossibleTransaction<false>, id: number) {
    const { group } = await prisma.interestGroup.findUniqueOrThrow({
        where: { id },
        select: { group: { select: { id: true, pensioned: true } } },
    })
    return { groupId: group.id, pensioned: group.pensioned }
}

/** For a rule that needs no group: one that does not exist is not pensioned, so its operation says it is not found. */
async function isInterestGroupPensioned(prisma: PrismaPossibleTransaction<false>, id: number) {
    const interestGroup = await prisma.interestGroup.findUnique({
        where: { id },
        select: { group: { select: { pensioned: true } } },
    })
    return interestGroup?.group.pensioned ?? false
}
