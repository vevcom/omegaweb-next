import '@ow-server-only'
import { committeeContract } from './contract'
import { committeeExpandedIncluder, committeeLogoIncluder } from './constants'
import { committeeLogoCollection } from './committeeLogoCollection'
import { chatSpaceOfCommittee } from './chatSpace'
import { groupOperations } from '@/services/groups/operations'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { defineOperation } from '@/services/serviceOperation'
import {
    implementGroupType,
    implementManualMigrationPerGroup,
    implementReorderMembersOperation,
    implementMemberManagement,
} from '@/services/groups/implementGroupType'
import { articleRelationsIncluder } from '@/cms/articles/constants'
import { implementArticleOperations } from '@/cms/articles/implement'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { applyReordering } from '@/lib/reordering'
import { GroupType } from '@/prisma-generated-pn-types'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { implementSearchOperation } from '@/services/search/implement'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { implementSocialIconsUpdate } from '@/services/socialIcons/implement'
import { ownedSocialIcons } from '@/services/socialIcons/ownedSocialIcons'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Prisma } from '@/prisma-generated-pn-types'

const readAll = defineOperation(committeeContract.readAll, {
    read: true,
    operation: async ({ prisma }) => {
        const defaultCommitteeLogo = await readDefaultCommitteeLogo()

        const committees = await prisma.committee.findMany({
            include: committeeLogoIncluder,
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
        })

        return committees.map(committee => ({
            ...committee,
            logoImage: committee.logoImage ?? defaultCommitteeLogo
        }))
    }
})

const search = implementSearchOperation(committeeContract.search, {
    find: async ({ prisma, query, take }) => {
        const defaultCommitteeLogo = await readDefaultCommitteeLogo()

        const committees = await prisma.committee.findMany({
            take,
            where: {
                OR: [
                    { name: { contains: query, mode: 'insensitive' } },
                    { shortName: { contains: query, mode: 'insensitive' } },
                ],
            },
            include: committeeLogoIncluder,
            // The order the admins set, which the committees page keeps and the global search shows.
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
        })

        return committees.map(committee => ({
            ...committee,
            logoImage: committee.logoImage ?? defaultCommitteeLogo
        }))
    },
    toSearchResult: committee => ({
        key: `committee-${committee.id}`,
        href: committeeRoutes.committee(committee).href,
        label: committee.name,
        sublabel: committee.group.pensioned ? 'Pensjonert' : undefined,
        image: committee.logoImage,
    }),
})

const read = defineOperation(committeeContract.read, {
    read: true,
    operation: async ({ prisma, params }) => {
        const defaultCommitteeLogo = await readDefaultCommitteeLogo()

        const result = await prisma.committee.findUniqueOrThrow({
            where: params,
            include: committeeExpandedIncluder,
        })

        return {
            ...result,
            logoImage: result.logoImage ?? defaultCommitteeLogo,
            coverImage: result.committeeArticle.coverImage,
            socialIcons: ownedSocialIcons(result.socialIcons),
        }
    }
})

const readArticle = defineOperation(committeeContract.readArticle, {
    read: true,
    operation: async ({ prisma, params }) => (await prisma.committee.findUniqueOrThrow({
        where: params,
        select: {
            committeeArticle: {
                include: articleRelationsIncluder,
            }
        }
    })).committeeArticle
})

const article = implementArticleOperations(committeeContract.article, {
    authorizerData: ({ implementationParams, prisma }) => readGroupOfCommittee(
        prisma,
        { shortName: implementationParams.shortName },
    ),
    ownedArticles: async ({ implementationParams }) => [
        await readArticle.internalCall({ params: { shortName: implementationParams.shortName } }),
    ],
})

const readParagraph = defineOperation(committeeContract.readParagraph, {
    read: true,
    operation: async ({ prisma, params }) => (await prisma.committee.findUniqueOrThrow({
        where: params,
        select: {
            paragraph: true,
        }
    })).paragraph
})

const updateParagraphContent = cmsParagraphOperations.updateContent.implement(committeeContract.updateParagraphContent, {
    authorizerData: ({ implementationParams, prisma }) => readGroupOfCommittee(
        prisma,
        { shortName: implementationParams.shortName },
    ),
    ownershipCheck: async ({ implementationParams, params }) =>
        (await readParagraph.internalCall({
            params: { shortName: implementationParams.shortName }
        })).id === params.paragraphId,
})

const updateSocialIcons = implementSocialIconsUpdate(committeeContract.updateSocialIcons, {
    authorizerData: ({ implementationParams, prisma }) => readGroupOfCommittee(
        prisma,
        { id: implementationParams.committeeId },
    ),
})

const updateLogo = defineOperation(committeeContract.updateLogo, {
    read: false,
    authorizerData: ({ params, prisma }) => readGroupOfCommittee(prisma, { shortName: params.shortName }),
    transaction: 'OPENS',
    operation: async ({ prisma, params, data }) => {
        const newImage = await prisma.$transaction(async tx => {
            const existingCommittee = await tx.committee.findUniqueOrThrow({
                where: { shortName: params.shortName },
            })

            const uploadedImage =
                await committeeLogoCollection.internal.uploadImage.internalCall({ prisma: tx, data })

            await tx.committee.update({
                where: { id: existingCommittee.id },
                data: {
                    logoImage: {
                        connect: { id: uploadedImage.id }
                    }
                }
            })

            // A previous logoImageId is always an upload owned 1:1 by this committee (never the
            // shared default, since that's only ever resolved at read time) - safe to destroy.
            if (existingCommittee.logoImageId) {
                await committeeLogoCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: { imageId: existingCommittee.logoImageId }
                })
            }

            return uploadedImage
        }, { timeout: 20000 })
        return newImage
    }
})

const destroy = defineOperation(committeeContract.destroy, {
    read: false,
    authorizerData: async ({ params, prisma }) => ({
        pensioned: await isCommitteePensioned(prisma, { id: params.id }),
    }),
    transaction: 'OPENS',
    operation: async ({ prisma, params }) => {
        // Everything the committee owns goes in one transaction.
        const committee = await prisma.$transaction(async tx => {
            await chatSpaceOfCommittee.destroy(tx, (await readGroupOfCommittee(tx, { id: params.id })).groupId)
            const deleted = await tx.committee.delete({
                where: {
                    id: params.id,
                },
            })
            await cmsParagraphOperations.destroy.internalCall({
                prisma: tx,
                params: { paragraphId: deleted.paragraphId },
            })
            await article.internal.destroy.internalCall({
                prisma: tx,
                params: { articleId: deleted.committeeArticleId },
            })
            if (deleted.logoImageId) {
                await committeeLogoCollection.internal.destroyImage.internalCall({
                    prisma: tx,
                    params: { imageId: deleted.logoImageId },
                })
            }
            await groupOperations.destroy.internalCall({
                prisma: tx,
                params: { groupId: deleted.groupId },
            })
            return deleted
        })

        return committee
    }
})

const create = defineOperation(committeeContract.create, {
    read: false,
    transaction: 'OPENS',
    operation: ({ prisma, data }) => prisma.$transaction(async tx => {
        const logoImage = data.imageFile
            ? await committeeLogoCollection.internal.uploadImage.internalCall({
                prisma: tx,
                data: {
                    imageFile: data.imageFile,
                    imageAlt: data.imageAlt || `Komitélogoen til ${data.name}`,
                    imageName: data.imageName,
                    imageLicenseId: data.imageLicenseId,
                    imageCredit: data.imageCredit,
                }
            })
            : null

        const createdArticle = await article.internal.create.internalCall({ prisma: tx, data: {} })

        const paragraph = await cmsParagraphOperations.create.internalCall({
            prisma: tx,
            data: { name: `Paragraph for ${data.name}` },
        })

        const order = (await omegaOrderOperations.readCurrent.internalCall({ prisma: tx })).order
        const { _max: { position: lastPosition } } = await tx.committee.aggregate({ _max: { position: true } })

        return await tx.committee.create({
            data: {
                name: data.name,
                shortName: data.shortName,
                position: (lastPosition ?? -1) + 1,
                logoImage: logoImage ? {
                    connect: {
                        id: logoImage.id,
                    },
                } : undefined,
                paragraph: {
                    connect: {
                        id: paragraph.id,
                    }
                },
                group: {
                    create: {
                        groupType: GroupType.COMMITTEE,
                        order,
                    }
                },
                committeeArticle: {
                    connect: {
                        id: createdArticle.id
                    }
                }
            },
            include: {
                logoImage: { include: expandedImageIncluder },
            },
        })
    }, { timeout: 20000 })
})

const update = defineOperation(committeeContract.update, {
    read: false,
    authorizerData: async ({ params, prisma }) => ({
        pensioned: await isCommitteePensioned(prisma, { id: params.id }),
    }),
    operation: async ({ prisma, params, data }) => {
        const defaultCommitteeLogo = await readDefaultCommitteeLogo()

        const committee = await prisma.committee.update({
            where: {
                id: params.id,
            },
            data,
            include: {
                logoImage: { include: expandedImageIncluder },
            },
        })
        await chatSpaceOfCommittee.rename(prisma, committee.groupId, committee.name)

        return {
            ...committee,
            logoImage: committee.logoImage ?? defaultCommitteeLogo
        }
    }
})

/**
 * Sets the order committees are listed in. Pensioned committees are listed apart from the rest, so
 * they are left out of the list and keep their positions.
 */
const reorder = defineOperation(committeeContract.reorder, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, data }) => {
        const committees = await prisma.committee.findMany({
            where: { group: { pensioned: false } },
            select: { id: true },
        })
        await applyReordering(
            data.committeeIds,
            committees.map(committee => committee.id),
            (id, position) => prisma.committee.update({ where: { id }, data: { position } }),
        )
    },
})

const commonGroupOperations = implementGroupType(committeeContract.groupType, GroupType.COMMITTEE)

const memberManagement = implementMemberManagement(committeeContract.members, GroupType.COMMITTEE)

const memberOrdering = implementReorderMembersOperation(committeeContract.reorderMembers, GroupType.COMMITTEE)

const migration = implementManualMigrationPerGroup(committeeContract.migration, GroupType.COMMITTEE)

export const committeeOperations = {
    create,
    update,
    reorder,
    updateLogo,
    readAll,
    search,
    read,
    readExpanded: commonGroupOperations.readExpanded,
    readMembers: commonGroupOperations.readMembers,
    readMembershipsOfUser: commonGroupOperations.readMembershipsOfUser,
    addMembers: memberManagement.addMembers,
    removeMembers: memberManagement.removeMembers,
    setMemberAdmin: memberManagement.setMemberAdmin,
    setMemberTitle: memberManagement.setMemberTitle,
    reorderMembers: memberOrdering.reorderMembers,
    destroyMembership: memberManagement.destroyMembership,
    migrateGroup: migration.migrateGroup,
    pension: migration.pension,
    readArticle,
    readParagraph,
    updateParagraphContent,
    updateSocialIcons,
    destroy,
    article,
    imageCollection: committeeLogoCollection,
} as const

async function readDefaultCommitteeLogo() {
    return standardImageCollectionOperations.readStandardImage.internalCall({
        params: { standardImage: 'DEFAULT_COMMITTEE_LOGO' },
    })
}

/** The group behind a committee, for its authorizers, without the rest of it. */
async function readGroupOfCommittee(
    prisma: PrismaPossibleTransaction<false>,
    where: Prisma.CommitteeWhereUniqueInput,
) {
    const { group } = await prisma.committee.findUniqueOrThrow({
        where,
        select: { group: { select: { id: true, pensioned: true } } },
    })
    return { groupId: group.id, pensioned: group.pensioned }
}

/**
 * For an authorizer that needs no group: one that does not exist is not pensioned, so its operation says it is not found.
 */
async function isCommitteePensioned(prisma: PrismaPossibleTransaction<false>, where: Prisma.CommitteeWhereUniqueInput) {
    const committee = await prisma.committee.findUnique({ where, select: { group: { select: { pensioned: true } } } })
    return committee?.group.pensioned ?? false
}
