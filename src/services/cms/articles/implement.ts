import { articleOperations } from './operations'
import { articleSchemas } from './schemas'
import { articleSectionOperations } from '@/cms/articleSections/operations'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { cmsLinkOperations } from '@/cms/links/operations'
import { implementUpdateArticleSectionOperations } from '@/cms/articleSections/implement'
import { cmsImageOperations } from '@/cms/images/operations'
import { cmsImageAuth } from '@/cms/images/auth'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { ArgsAuthGetterAndOwnershipCheck, PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Authorizer } from '@/auth/authorizer/Authorizer'
import type { Prisma, SpecialCmsArticle } from '@/prisma-generated-pn-types'
import type { Awaitable } from '@/lib/awaitable'
import type { articleContract } from './contract'
import type { articleSectionContract } from '@/cms/articleSections/contract'
import type { articleSectionSchemas } from '@/cms/articleSections/schemas'
import type { ArticleSectionPart } from '@/cms/articleSections/types'
import type { AsksForLinkedImage, LinkedImageRule } from '@/cms/images/implement'
import type { LinkedImageRuleData } from '@/cms/images/auth'
import type { SpecialCmsRule } from '@/cms/types'
import type { ContractEntry, ImplementedEntry, ImplementingNothing } from '@/services/serviceContract'

type ParamsSchema = typeof articleSchemas.params.update
type OwnedArticle = Prisma.ArticleGetPayload<{
    include: {
        coverImage: true,
        articleSections: {
            include: {
                cmsImage: true,
                cmsParagraph: true,
                cmsLink: true,
            }
        }
    }
}>
type OwnerArgs<ImplementationParamsSchema extends z.ZodTypeAny> = {
    prisma: PrismaPossibleTransaction<false>,
    implementationParams: z.infer<ImplementationParamsSchema>,
}

type UpdateConfig<ImplementationParamsSchema extends z.ZodTypeAny> = {
    implementationParamsSchema: ImplementationParamsSchema,
    authorizer: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<Authorizer>,
    ownedArticles: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<OwnedArticle[]>,
    /**
     * Runs after authorization and before any of these operations. It lets the owner refuse the
     * whole set at once - a pensioned group, say, whose content may no longer be edited.
     */
    beforeRun?: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<void>,
}

/** Everything a user changes in an article: its name, cover, sections and the cms parts of those. */
function implementUpdateArticleOperations<
    const ImplementationParamsSchema extends z.ZodTypeAny
>({
    implementationParamsSchema,
    authorizer,
    ownedArticles,
    beforeRun,
}: UpdateConfig<ImplementationParamsSchema>) {
    const ownershipCheckArticle = async (
        args: Omit<ArgsAuthGetterAndOwnershipCheck<false, ParamsSchema, undefined, ImplementationParamsSchema>, 'data'>
    ) => {
        const ownedArticleIds = (await ownedArticles(args)).map(article => article.id)
        return ownedArticleIds.includes(args.params.articleId)
    }

    return {
        update: articleOperations.update.implement({
            implementationParamsSchema,
            authorizer,
            beforeRun,
            ownershipCheck: ownershipCheckArticle
        }),
        addSection: articleOperations.addSection.implement({
            implementationParamsSchema,
            authorizer,
            beforeRun,
            ownershipCheck: ownershipCheckArticle
        }),
        reorderSections: articleOperations.reorderSections.implement({
            implementationParamsSchema,
            authorizer,
            beforeRun,
            ownershipCheck: ownershipCheckArticle
        }),
        coverImage: cmsImageOperations.update.implement({
            implementationParamsSchema,
            authorizer: async (args) => cmsImageAuth.update(
                await authorizer(args),
                await cmsImageOperations.readCollectionOfLinkedImage.internalCall({
                    prisma: args.prisma,
                    params: { imageId: args.data.imageId },
                }),
            ),
            beforeRun,
            ownershipCheck: async (args) => {
                const coverCmsImagesIds = (await ownedArticles(args)).map(article => article.coverImage.id)
                return coverCmsImagesIds.includes(args.params.cmsImageId)
            }
        }),
        articleSections: implementUpdateArticleSectionOperations({
            implementationParamsSchema,
            authorizer,
            beforeRun,
            ownedArticleSections: async (args) => {
                const ownedArticlesComputed = await ownedArticles(args)
                const ownedArticleSections = ownedArticlesComputed.flatMap(article => article.articleSections)
                return ownedArticleSections
            },
            destroyOnEmpty: true,
        })
    } as const
}

export type UpdateArticleOperations = ReturnType<typeof implementUpdateArticleOperations<z.ZodTypeAny>>

/**
 * The operations of the articles a service owns. The owner creates an article in the transaction
 * that writes its own row and destroys it after that row, both through `internal`.
 */
export function implementArticleOperations<
    const ImplementationParamsSchema extends z.ZodTypeAny
>({ maxNameLength, ...updateConfig }: UpdateConfig<ImplementationParamsSchema> & {
    maxNameLength: number,
}) {
    return {
        internal: {
            create: defineSubOperation({
                dataSchema: () => articleSchemas.data.create({ maxNameLength }),
                operation: () => ({ data }) => articleOperations.create.internalCall({
                    data,
                    dataSchemaImplementationFields: { maxNameLength },
                    operationImplementationFields: { special: null },
                }),
            }),
            update: articleOperations.update,
            destroy: articleOperations.destroy,
        },
        ...implementUpdateArticleOperations(updateConfig),
    } as const
}

/**
 * The operations of the one special article a service owns. `special` is the ownership check, so
 * the owner never writes one: `read` takes no params, and the update operations only reach the
 * article of that special. The article is created empty when first read. An owner in the contract
 * form gives its `read` entry and its implementations of `articleContract` and
 * `articleSectionContract`, each on a key of its contract, and an owner not yet moved its rules.
 */
export function implementSpecialArticle<
    ReadMark,
    UpdateMark,
    AddSectionMark,
    ReorderSectionsMark,
    CoverImageMark,
    CoverImageRule extends LinkedImageRule,
    SectionUpdateMark,
    AddPartMark,
    RemovePartMark,
    ParagraphMark,
    ImageMark,
    ImageRule extends LinkedImageRule,
    LinkMark,
>(
    owner: {
        readonly read: ContractEntry<ReadMark, undefined, undefined, SpecialCmsRule> & ImplementingNothing,
        readonly article: ImplementedSpecialArticle<
            UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, CoverImageRule
        > & { readonly coverImage: AsksForLinkedImage<CoverImageRule> },
        readonly articleSections: ImplementedSpecialArticleSections<
            SectionUpdateMark, AddPartMark, RemovePartMark, ParagraphMark, ImageMark, ImageRule, LinkMark
        > & { readonly cmsImage: AsksForLinkedImage<ImageRule> },
    },
    options: { special: SpecialCmsArticle },
): ReturnType<typeof implementImplementedSpecialArticle<
    ReadMark, UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SectionUpdateMark, AddPartMark,
    RemovePartMark, ParagraphMark, ImageMark, LinkMark
>>

export function implementSpecialArticle(config: {
    special: SpecialCmsArticle,
    authorizers: {
        read: Authorizer,
        update: Authorizer,
    },
}): ReturnType<typeof implementSpecialArticleByAuthorizers>

export function implementSpecialArticle<
    ReadMark,
    UpdateMark,
    AddSectionMark,
    ReorderSectionsMark,
    CoverImageMark,
    SectionUpdateMark,
    AddPartMark,
    RemovePartMark,
    ParagraphMark,
    ImageMark,
    LinkMark,
>(
    ownerOrConfig:
        | ImplementedSpecialArticleOwner<
            ReadMark, UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SectionUpdateMark, AddPartMark,
            RemovePartMark, ParagraphMark, ImageMark, LinkMark
        >
        | { special: SpecialCmsArticle, authorizers: { read: Authorizer, update: Authorizer } },
    options?: { special: SpecialCmsArticle },
) {
    if ('authorizers' in ownerOrConfig) return implementSpecialArticleByAuthorizers(ownerOrConfig)
    if (!options) throw new Error('An implemented special article was given no special.')
    return implementImplementedSpecialArticle(ownerOrConfig, options)
}

function implementImplementedSpecialArticle<
    ReadMark,
    UpdateMark,
    AddSectionMark,
    ReorderSectionsMark,
    CoverImageMark,
    SectionUpdateMark,
    AddPartMark,
    RemovePartMark,
    ParagraphMark,
    ImageMark,
    LinkMark,
>(
    { read: readEntry, article, articleSections }: ImplementedSpecialArticleOwner<
        ReadMark, UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SectionUpdateMark, AddPartMark,
        RemovePartMark, ParagraphMark, ImageMark, LinkMark
    >,
    { special }: { special: SpecialCmsArticle },
) {
    const read = readSpecialArticle(special)
    const ownedArticle = () => read.internalCall({})
    const ownsArticle = async ({ params }: { params: { articleId: number } }) => (
        (await ownedArticle()).id === params.articleId
    )
    const ownedSections = async () => (await ownedArticle()).articleSections
    const ownsSection = async ({ params }: { params: ArticleSectionAddress }) => (
        isOwnedSection(await ownedSections(), params)
    )
    const ownedPartIds = async (part: ArticleSectionPart) => (await ownedSections())
        .map(section => section[part]?.id)
        .filter(id => id !== undefined)

    return {
        special,

        internal: {
            read,
        },

        read: defineOperation(readEntry, { operation: () => read.internalCall({}) }),

        update: {
            update: articleOperations.update.implement(article.update, { ownershipCheck: ownsArticle }),
            addSection: articleOperations.addSection.implement(article.addSection, { ownershipCheck: ownsArticle }),
            reorderSections: articleOperations.reorderSections.implement(article.reorderSections, {
                ownershipCheck: ownsArticle,
            }),
            coverImage: cmsImageOperations.update.implement(article.coverImage, {
                authorizerData: linkedImageRuleData,
                ownershipCheck: async ({ params }) => (await ownedArticle()).coverImage.id === params.cmsImageId,
            }),
            articleSections: {
                update: articleSectionOperations.update.implement(articleSections.update, { ownershipCheck: ownsSection }),
                addPart: articleSectionOperations.addPart.implement(articleSections.addPart, {
                    ownershipCheck: ownsSection,
                }),
                removePart: articleSectionOperations.removePartInArticle.implement(articleSections.removePart, {
                    ownershipCheck: ownsSection,
                }),
                cmsParagraph: cmsParagraphOperations.updateContent.implement(articleSections.cmsParagraph, {
                    ownershipCheck: async ({ params }) => (await ownedPartIds('cmsParagraph')).includes(params.paragraphId),
                }),
                cmsImage: cmsImageOperations.update.implement(articleSections.cmsImage, {
                    authorizerData: linkedImageRuleData,
                    ownershipCheck: async ({ params }) => (await ownedPartIds('cmsImage')).includes(params.cmsImageId),
                }),
                cmsLink: cmsLinkOperations.update.implement(articleSections.cmsLink, {
                    ownershipCheck: async ({ params }) => (await ownedPartIds('cmsLink')).includes(params.linkId),
                }),
            },
        },
    } as const
}

function implementSpecialArticleByAuthorizers({ special, authorizers }: {
    special: SpecialCmsArticle,
    authorizers: {
        read: Authorizer,
        update: Authorizer,
    },
}) {
    const read = readSpecialArticle(special)

    return {
        special,

        internal: {
            read,
        },

        read: defineOperation({
            authorizer: () => authorizers.read,
            operation: () => read.internalCall({}),
        }),

        update: implementUpdateArticleOperations({
            implementationParamsSchema: z.undefined(),
            authorizer: () => authorizers.update,
            ownedArticles: async () => [await read.internalCall({})],
        }),
    } as const
}

function readSpecialArticle(special: SpecialCmsArticle) {
    return defineSubOperation({
        operation: () => () => articleOperations.readSpecial.internalCall({ params: { special } }),
    })
}

/** The collection of the image an update links in, for the rule `cmsImageAuth.updateRule` made. */
async function linkedImageRuleData({ prisma, data }: {
    prisma: PrismaPossibleTransaction<false>,
    data: { imageId?: number },
}): Promise<LinkedImageRuleData> {
    return {
        linkedImageCollection: await cmsImageOperations.readCollectionOfLinkedImage.internalCall({
            prisma,
            params: { imageId: data.imageId },
        }),
    }
}

function isOwnedSection(sections: { id: number, name: string }[], address: ArticleSectionAddress) {
    if (address.articleSectionId !== undefined) return sections.some(section => section.id === address.articleSectionId)
    return sections.some(section => section.name === address.articleSectionName)
}

type ArticleSectionAddress = z.infer<typeof articleSectionSchemas.params.update>

type ArticleContract = typeof articleContract
type ArticleSectionContract = typeof articleSectionContract

/** An owner's implementation of `articleContract` for its special article, on a key of its contract. */
type ImplementedSpecialArticle<
    UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, CoverImageRule extends LinkedImageRule,
> = {
    readonly update: ImplementedEntry<ArticleContract['update'], UpdateMark, SpecialCmsRule, undefined>,
    readonly addSection: ImplementedEntry<ArticleContract['addSection'], AddSectionMark, SpecialCmsRule, undefined>,
    readonly reorderSections: ImplementedEntry<
        ArticleContract['reorderSections'], ReorderSectionsMark, SpecialCmsRule, undefined
    >,
    readonly coverImage: ImplementedEntry<ArticleContract['coverImage'], CoverImageMark, CoverImageRule, undefined>,
}

/** An owner's implementation of `articleSectionContract` for the sections of its special article. */
type ImplementedSpecialArticleSections<
    UpdateMark, AddPartMark, RemovePartMark, ParagraphMark, ImageMark, ImageRule extends LinkedImageRule, LinkMark,
> = {
    readonly update: ImplementedEntry<ArticleSectionContract['update'], UpdateMark, SpecialCmsRule, undefined>,
    readonly addPart: ImplementedEntry<ArticleSectionContract['addPart'], AddPartMark, SpecialCmsRule, undefined>,
    readonly removePart: ImplementedEntry<ArticleSectionContract['removePart'], RemovePartMark, SpecialCmsRule, undefined>,
    readonly cmsParagraph: ImplementedEntry<
        ArticleSectionContract['cmsParagraph'], ParagraphMark, SpecialCmsRule, undefined
    >,
    readonly cmsImage: ImplementedEntry<ArticleSectionContract['cmsImage'], ImageMark, ImageRule, undefined>,
    readonly cmsLink: ImplementedEntry<ArticleSectionContract['cmsLink'], LinkMark, SpecialCmsRule, undefined>,
}

/** The owner as the implementation takes it, with the image rules as `LinkedImageRule`s, once checked by the overload. */
type ImplementedSpecialArticleOwner<
    ReadMark, UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SectionUpdateMark, AddPartMark,
    RemovePartMark, ParagraphMark, ImageMark, LinkMark,
> = {
    readonly read: ContractEntry<ReadMark, undefined, undefined, SpecialCmsRule> & ImplementingNothing,
    readonly article: ImplementedSpecialArticle<
        UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, LinkedImageRule
    >,
    readonly articleSections: ImplementedSpecialArticleSections<
        SectionUpdateMark, AddPartMark, RemovePartMark, ParagraphMark, ImageMark, LinkedImageRule, LinkMark
    >,
}
