import '@ow-server-only'
import { interestGroupContract } from './contract'
import { groupOperations } from '@/services/groups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { articleSectionsRelationsIncluder } from '@/services/cms/articleSections/constants'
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
import { interestGroupRoutes } from '@/app/(omegaweb)/interest-groups/routes'
import { socialInputsSelection } from '@/services/socialIcons/constants'
import { implementSocialIconsUpdate } from '@/services/socialIcons/implement'
import { ownedSocialIcons } from '@/services/socialIcons/ownedSocialIcons'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

const commonGroupOperations = implementGroupType(interestGroupContract.groupType, GroupType.INTEREST_GROUP)

const memberManagement = implementMemberManagement(interestGroupContract.members, GroupType.INTEREST_GROUP)

const migration = implementManualMigrationPerGroup(interestGroupContract.migration, GroupType.INTEREST_GROUP)

const articleSection = implementArticleSectionOperations(interestGroupContract.articleSection, {
    authorizerData: ({ implementationParams, prisma }) => readGroupOfInterestGroup(
        prisma,
        implementationParams.interestGroupId,
    ),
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
    create: defineOperation(interestGroupContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const { order } = await omegaOrderOperations.readCurrent.internalCall({})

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

    readMany: defineOperation(interestGroupContract.readMany, {
        read: true,
        operation: async ({ prisma }) => {
            const interestGroups = await prisma.interestGroup.findMany({
                include: {
                    articleSection: {
                        include: articleSectionsRelationsIncluder,
                    },
                    group: { select: { pensioned: true } },
                    socialIcons: { select: socialInputsSelection },
                },
                orderBy: [
                    { name: 'asc' },
                    { id: 'asc' },
                ]
            })
            return interestGroups.map(interestGroup => ({
                ...interestGroup,
                socialIcons: ownedSocialIcons(interestGroup.socialIcons),
            }))
        }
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
            href: interestGroupRoutes.interestGroup(interestGroup).href,
            label: interestGroup.name,
            sublabel: interestGroup.group.pensioned ? 'Pensjonert' : undefined,
            image: null,
        }),
    }),

    read: defineOperation(interestGroupContract.read, {
        read: true,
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

    update: defineOperation(interestGroupContract.update, {
        read: false,
        authorizerData: ({ prisma, params }) => readGroupOfInterestGroup(prisma, params.id),
        operation: ({ prisma, params: { id }, data }) => prisma.interestGroup.update({
            where: { id },
            data,
        }),
    }),

    destroy: defineOperation(interestGroupContract.destroy, {
        read: false,
        authorizerData: async ({ prisma, params }) => ({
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

    updateSocialIcons: implementSocialIconsUpdate(interestGroupContract.updateSocialIcons, {
        authorizerData: ({ implementationParams, prisma }) => readGroupOfInterestGroup(
            prisma,
            implementationParams.interestGroupId,
        ),
    }),
} as const

/** The group behind an interest group, for its authorizers. */
async function readGroupOfInterestGroup(prisma: PrismaPossibleTransaction<false>, id: number) {
    const { group } = await prisma.interestGroup.findUniqueOrThrow({
        where: { id },
        select: { group: { select: { id: true, pensioned: true } } },
    })
    return { groupId: group.id, pensioned: group.pensioned }
}

/**
 * For an authorizer that needs no group: one that does not exist is not pensioned, so its operation says it is not found.
 */
async function isInterestGroupPensioned(prisma: PrismaPossibleTransaction<false>, id: number) {
    const interestGroup = await prisma.interestGroup.findUnique({
        where: { id },
        select: { group: { select: { pensioned: true } } },
    })
    return interestGroup?.group.pensioned ?? false
}
