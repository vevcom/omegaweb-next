import '@ow-server-only'
import { committeeContract } from './contract'
import { committeeAuth } from './auth'
import { committeeExpandedIncluder, committeeLogoIncluder } from './constants'
import { committeeSchemas } from './schemas'
import { committeeLogoCollection } from './committeeLogoCollection'
import { chatSpaceOfCommittee } from './chatSpace'
import { groupOperations } from '@/services/groups/operations'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { defineOperation } from '@/services/serviceOperation'
import {
    implementGroupType,
    implementManualMigrationPerGroup,
    implementReorderMembersOperation,
    implementSimpleAddRemoveMembersOperation,
    ruleDataOfGroup,
    ruleDataOfPensionableGroup,
    ruleDataOfUser,
} from '@/services/groups/implementGroupType'
import { articleRelationsIncluder } from '@/cms/articles/constants'
import { implementArticleOperations } from '@/cms/articles/implement'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { applyReordering } from '@/lib/reordering'
import { GroupType } from '@/prisma-generated-pn-types'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { implementSearchOperation } from '@/services/search/implement'
import { omegaLinks } from '@/app/(omegaweb)/links'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Prisma } from '@/prisma-generated-pn-types'

const readAll = defineOperation({
    authorizer: () => committeeAuth.readAll,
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
        href: omegaLinks.committee(committee),
        label: committee.name,
        sublabel: committee.group.pensioned ? 'Pensjonert' : undefined,
        image: committee.logoImage,
    }),
})

const read = defineOperation({
    authorizer: () => committeeAuth.read,
    paramsSchema: committeeSchemas.params.read,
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
        }
    }
})

const readArticle = defineOperation({
    authorizer: () => committeeAuth.readArticle,
    paramsSchema: committeeSchemas.params.readArticle,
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
    maxNameLength: 30,
    ruleData: ({ implementationParams, prisma }) => readGroupOfCommittee(
        prisma,
        { shortName: implementationParams.shortName },
    ),
    ownedArticles: async ({ implementationParams }) => [
        await readArticle({ params: { shortName: implementationParams.shortName }, bypassAuth: true }),
    ],
})

const readParagraph = defineOperation({
    authorizer: () => committeeAuth.readParagraph,
    paramsSchema: committeeSchemas.params.readParagraph,
    operation: async ({ prisma, params }) => (await prisma.committee.findUniqueOrThrow({
        where: params,
        select: {
            paragraph: true,
        }
    })).paragraph
})

const updateParagraphContent = cmsParagraphOperations.updateContent.implement({
    implementationParamsSchema: committeeSchemas.params.updateParagraphContent,
    authorizer: async ({ implementationParams, prisma }) => committeeAuth.updateParagraphContent.data(
        await readGroupOfCommittee(prisma, { shortName: implementationParams.shortName }),
    ),
    ownershipCheck: async ({ implementationParams, params }) =>
        (await readParagraph({
            params: { shortName: implementationParams.shortName },
            bypassAuth: true
        })).id === params.paragraphId,
})

const updateLogo = defineOperation({
    authorizer: async ({ params, prisma }) => committeeAuth.updateLogo.data(
        await readGroupOfCommittee(prisma, { shortName: params.shortName }),
    ),
    paramsSchema: committeeSchemas.params.updateLogo,
    dataSchema: committeeSchemas.data.updateLogo,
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
        })
        return newImage
    }
})

const destroy = defineOperation({
    authorizer: async ({ params, prisma }) => committeeAuth.destroy.data({
        pensioned: await isCommitteePensioned(prisma, { id: params.id }),
    }),
    paramsSchema: committeeSchemas.params.destroy,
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

const create = defineOperation({
    authorizer: () => committeeAuth.create,
    dataSchema: committeeSchemas.data.create,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, data }) => {
        const logoImage = data.imageFile
            ? await committeeLogoCollection.internal.uploadImage.internalCall({
                prisma,
                data: {
                    imageFile: data.imageFile,
                    imageAlt: data.imageAlt || `Komitélogoen til ${data.name}`,
                    imageName: data.imageName,
                    imageLicenseId: data.imageLicenseId,
                    imageCredit: data.imageCredit,
                }
            })
            : null

        const createdArticle = await article.internal.create.internalCall({ prisma, data: {} })

        const paragraph = await cmsParagraphOperations.create.internalCall({
            prisma,
            data: { name: `Paragraph for ${data.name}` },
            operationImplementationFields: { special: null }
        })

        const order = (await omegaOrderOperations.readCurrent({ bypassAuth: true })).order
        const { _max: { position: lastPosition } } = await prisma.committee.aggregate({ _max: { position: true } })

        return await prisma.committee.create({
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
    }
})

const update = defineOperation({
    authorizer: async ({ params, prisma }) => committeeAuth.update.data({
        pensioned: await isCommitteePensioned(prisma, { id: params.id }),
    }),
    paramsSchema: committeeSchemas.params.update,
    dataSchema: committeeSchemas.data.update,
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

const commonGroupOperations = implementGroupType(committeeContract.groupType, {
    type: GroupType.COMMITTEE,
    ruleData: {
        readExpanded: {},
        readMembers: ruleDataOfGroup,
        readMembershipsOfUser: ruleDataOfUser,
    },
})

const memberManagement = implementSimpleAddRemoveMembersOperation({
    type: GroupType.COMMITTEE,
    auth: {
        addMembers: group => committeeAuth.addMembers.data(group),
        removeMembers: group => committeeAuth.removeMembers.data(group),
        setMemberAdmin: group => committeeAuth.setMemberAdmin.data(group),
        setMemberTitle: group => committeeAuth.setMemberTitle.data(group),
        destroyMembership: group => committeeAuth.destroyMembership.data(group),
    },
})

const memberOrdering = implementReorderMembersOperation(committeeContract.reorderMembers, {
    type: GroupType.COMMITTEE,
    ruleData: ruleDataOfPensionableGroup,
})

const migration = implementManualMigrationPerGroup(committeeContract.migration, {
    type: GroupType.COMMITTEE,
    ruleData: {
        migrateGroup: ruleDataOfPensionableGroup,
        pension: {},
    },
})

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
    destroy,
    article,
} as const

async function readDefaultCommitteeLogo() {
    return standardImageCollectionOperations.readStandardImage({
        params: { standardImage: 'DEFAULT_COMMITTEE_LOGO' },
    })
}

/** The group behind a committee, for its rules, without the rest of it. */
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

/** For a rule that needs no group: one that does not exist is not pensioned, so its operation says it is not found. */
async function isCommitteePensioned(prisma: PrismaPossibleTransaction<false>, where: Prisma.CommitteeWhereUniqueInput) {
    const committee = await prisma.committee.findUnique({ where, select: { group: { select: { pensioned: true } } } })
    return committee?.group.pensioned ?? false
}
