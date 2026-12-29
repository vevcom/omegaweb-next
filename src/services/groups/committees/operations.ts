import '@ow-server-only'
import { committeeContract } from './contract'
import { committeeLogoCollection } from './committeeLogoCollection'
import { chatSpaceOfCommittee } from './chatSpace'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { groupOperations } from '@/services/groups/operations'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { defineOperation } from '@/services/serviceOperation'
import {
    implementGroupType,
    implementManualMigrationPerGroup,
    implementReorderMembersOperation,
    implementMemberManagement,
} from '@/services/groups/implementGroupType'
import { implementArticleOperations } from '@/cms/articles/implement'
import { withArticleRelations } from '@/cms/articles/withArticleRelations'
import { withOwnedParts } from '@/cms/articles/withOwnedParts'
import { withLinkedImage } from '@/cms/images/withLinkedImage'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { applyReordering } from '@/lib/reordering'
import { GroupType } from '@/prisma-generated-pn-types'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'
import { implementSearchOperation } from '@/services/search/implement'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { or } from '@prisma/orm-postgres/orm-client'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

const withLogo = prisma8Of(root).orm.public.Committee
    .fragment(committees => committees.include('logoImage', logoImage => logoImage.with(withProcessedFiles)))

const readAll = defineOperation(committeeContract.readAll, {
    read: true,
    operation: async ({ prisma }) => {
        const defaultCommitteeLogo = await readDefaultCommitteeLogo()

        const committees = await committeesInOrder(prisma).all()

        return committees.map(committee => ({
            ...linked('Committee', committee),
            logoImage: committee.logoImage ?? defaultCommitteeLogo
        }))
    }
})

const search = implementSearchOperation(committeeContract.search, {
    find: async ({ prisma, query, take }) => {
        const defaultCommitteeLogo = await readDefaultCommitteeLogo()

        const committees = await committeesInOrder(prisma)
            .where(({ name, shortName }) => or(name.ilike(`%${query}%`), shortName.ilike(`%${query}%`)))
            .with(found => take !== undefined && found.limit(take))
            .all()

        return committees.map(committee => ({
            ...linked('Committee', committee),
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

const read = defineOperation(committeeContract.read, {
    read: true,
    operation: async ({ prisma, params }) => {
        const defaultCommitteeLogo = await readDefaultCommitteeLogo()

        const result = linked('Committee', await prisma8Of(prisma).orm.public.Committee
            .with(withLogo)
            .where(params)
            .include('committeeArticle', committeeArticle => committeeArticle
                .include('coverImage', coverImage => coverImage.with(withLinkedImage)))
            .include('group')
            .firstOrThrow())

        return {
            ...result,
            logoImage: result.logoImage ?? defaultCommitteeLogo,
            coverImage: result.committeeArticle.coverImage,
        }
    }
})

const readArticle = defineOperation(committeeContract.readArticle, {
    read: true,
    operation: async ({ prisma, params }) => linked('Committee', await prisma8Of(prisma).orm.public.Committee
        .where(params)
        .select('id')
        .include('committeeArticle', committeeArticle => committeeArticle.with(withArticleRelations))
        .firstOrThrow()).committeeArticle
})

const article = implementArticleOperations(committeeContract.article, {
    authorizerData: ({ implementationParams, prisma }) => readGroupOfCommittee(
        prisma,
        { shortName: implementationParams.shortName },
    ),
    ownedArticles: async ({ prisma, implementationParams }) => {
        const committee = await prisma8Of(prisma).orm.public.Committee
            .where({ shortName: implementationParams.shortName })
            .select('id')
            .include('committeeArticle', committeeArticle => committeeArticle.with(withOwnedParts))
            .firstOrThrow()
        return [linked('Committee', committee).committeeArticle]
    },
})

const readParagraph = defineOperation(committeeContract.readParagraph, {
    read: true,
    operation: async ({ prisma, params }) => (await prisma8Of(prisma).orm.public.Committee
        .where(params)
        .select('id')
        .include('paragraph')
        .firstOrThrow()).paragraph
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

const updateLogo = defineOperation(committeeContract.updateLogo, {
    read: false,
    authorizerData: ({ params, prisma }) => readGroupOfCommittee(prisma, { shortName: params.shortName }),
    transaction: 'OPENS',
    operation: async ({ prisma, params, data }) => {
        const newImage = await prisma.$transaction(async tx => {
            const { Committee } = prisma8Of(tx).orm.public
            const existingCommittee = await Committee
                .where({ shortName: params.shortName })
                .select('id', 'logoImageId')
                .firstOrThrow()

            const uploadedImage =
                await committeeLogoCollection.internal.uploadImage.internalCall({ prisma: tx, data })

            await orNotFound(Committee
                .whereUnique({ id: existingCommittee.id })
                .select('id')
                .updateFirst({ logoImageId: uploadedImage.id }))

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

const destroy = defineOperation(committeeContract.destroy, {
    read: false,
    authorizerData: async ({ params, prisma }) => ({
        pensioned: await isCommitteePensioned(prisma, params.id),
    }),
    transaction: 'OPENS',
    operation: async ({ prisma, params }) => {
        // Everything the committee owns goes in one transaction.
        const committee = await prisma.$transaction(async tx => {
            await chatSpaceOfCommittee.destroy(tx, (await readGroupOfCommittee(tx, { id: params.id })).groupId)
            const deleted = await orNotFound(
                prisma8Of(tx).orm.public.Committee.whereUnique({ id: params.id }).deleteFirst()
            )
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
        })

        const order = (await omegaOrderOperations.readCurrent.internalCall({})).order
        const { Committee } = prisma8Of(prisma).orm.public
        const { lastPosition } = await Committee.aggregate(aggregate => ({ lastPosition: aggregate.max('position') }))

        return await Committee.with(withLogo).create({
            name: data.name,
            shortName: data.shortName,
            position: (lastPosition ?? -1) + 1,
            logoImageId: logoImage?.id,
            paragraphId: paragraph.id,
            group: group => group.create({ groupType: GroupType.COMMITTEE, order }),
            committeeArticleId: createdArticle.id,
        })
    }
})

const update = defineOperation(committeeContract.update, {
    read: false,
    authorizerData: async ({ params, prisma }) => ({
        pensioned: await isCommitteePensioned(prisma, params.id),
    }),
    operation: async ({ prisma, params, data }) => {
        const defaultCommitteeLogo = await readDefaultCommitteeLogo()

        const committee = await orNotFound(
            prisma8Of(prisma).orm.public.Committee.with(withLogo).whereUnique({ id: params.id }).updateFirst(data)
        )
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
        const { Committee } = prisma8Of(prisma).orm.public
        const committees = await Committee
            .where(({ group }) => group.some({ pensioned: false }))
            .select('id')
            .all()
        await applyReordering(
            data.committeeIds,
            committees.map(committee => committee.id),
            (id, position) => orNotFound(Committee.whereUnique({ id }).select('id').updateFirst({ position })),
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
    destroy,
    article,
    imageCollection: committeeLogoCollection,
} as const

async function readDefaultCommitteeLogo() {
    return standardImageCollectionOperations.readStandardImage.internalCall({
        params: { standardImage: 'DEFAULT_COMMITTEE_LOGO' },
    })
}

/** The committees with their logos, in the order the admins set. */
function committeesInOrder(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.Committee
        .with(withLogo)
        .include('group', group => group.select('pensioned'))
        .orderBy([({ position }) => position.asc(), ({ id }) => id.asc()])
}

/** The group behind a committee, for its authorizers, without the rest of it. */
async function readGroupOfCommittee(
    prisma: PrismaPossibleTransaction<false>,
    which: { id: number } | { shortName: string },
) {
    const { group } = linked('Committee', await prisma8Of(prisma).orm.public.Committee
        .where(which)
        .select('id')
        .include('group', groupOfCommittee => groupOfCommittee.select('id', 'pensioned'))
        .firstOrThrow())
    return { groupId: group.id, pensioned: group.pensioned }
}

/**
 * For an authorizer that needs no group: one that does not exist is not pensioned, so its operation says it is not found.
 */
async function isCommitteePensioned(prisma: PrismaPossibleTransaction<false>, id: number) {
    const committee = await prisma8Of(prisma).orm.public.Committee
        .whereUnique({ id })
        .select('id')
        .include('group', group => group.select('pensioned'))
        .first()
    return committee ? linked('Committee', committee).group.pensioned : false
}
