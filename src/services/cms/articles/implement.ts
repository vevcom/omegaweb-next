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
import type { ContractEntry, ImplementedEntry, ImplementingNothing, Rule, RuleData } from '@/services/serviceContract'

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
 * that writes its own row and destroys it after that row, both through `internal`. An owner in the
 * contract form gives its contract, which holds its implementations of `articleContract` and
 * `articleSectionContract` on the keys `article` and `articleSections`, one rule for the article's
 * entries and one for its images, and `ruleData`, the data of the article's rule, which the images'
 * rule is given with the linked image's collection. An owner not yet moved gives its authorizer.
 */
export function implementArticleOperations<
    ImplementationParamsSchema extends z.ZodTypeAny,
    EntryRule extends Rule,
    ImageRule extends Rule,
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
    owner: {
        readonly article: ImplementedArticle<
            UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, EntryRule, ImageRule, ImplementationParamsSchema
        >,
        readonly articleSections: ImplementedArticleSections<
            SectionUpdateMark, AddPartMark, RemovePartMark, ParagraphMark, ImageMark, LinkMark, EntryRule, ImageRule,
            ImplementationParamsSchema
        >,
    },
    options: OwnedArticleOptions<ImplementationParamsSchema, RuleData<NoInfer<EntryRule>>>
        & ImageRuleTakes<NoInfer<EntryRule>, NoInfer<ImageRule>>,
): ReturnType<typeof implementOwnedArticles<
    ImplementationParamsSchema, UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SectionUpdateMark,
    AddPartMark, RemovePartMark, ParagraphMark, ImageMark, LinkMark
>>

export function implementArticleOperations<const ImplementationParamsSchema extends z.ZodTypeAny>(
    config: UpdateConfig<ImplementationParamsSchema> & { maxNameLength: number },
): ReturnType<typeof implementArticleOperationsByAuthorizer<ImplementationParamsSchema>>

export function implementArticleOperations<
    ImplementationParamsSchema extends z.ZodTypeAny,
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
        | OwnedArticleOwner<
            ImplementationParamsSchema, UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SectionUpdateMark,
            AddPartMark, RemovePartMark, ParagraphMark, ImageMark, LinkMark
        >
        | UpdateConfig<ImplementationParamsSchema> & { maxNameLength: number },
    options?: OwnedArticleOptions<ImplementationParamsSchema, object>,
) {
    if ('maxNameLength' in ownerOrConfig) return implementArticleOperationsByAuthorizer(ownerOrConfig)
    if (!options) throw new Error('Implemented articles were given no options.')
    return implementOwnedArticles(ownerOrConfig, options)
}

function implementOwnedArticles<
    ImplementationParamsSchema extends z.ZodTypeAny,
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
    { article, articleSections }: OwnedArticleOwner<
        ImplementationParamsSchema, UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SectionUpdateMark,
        AddPartMark, RemovePartMark, ParagraphMark, ImageMark, LinkMark
    >,
    { maxNameLength, ownedArticles, ruleData }: OwnedArticleOptions<ImplementationParamsSchema, object>,
) {
    type Args = OwnerArgs<ImplementationParamsSchema>
    const ownsArticle = async (args: Args & { params: { articleId: number } }) => (
        (await ownedArticles(args)).some(owned => owned.id === args.params.articleId)
    )
    const ownedSections = async (args: Args) => (await ownedArticles(args)).flatMap(owned => owned.articleSections)
    const ownsSection = async (args: Args & { params: ArticleSectionAddress }) => (
        isOwnedSection(await ownedSections(args), args.params)
    )
    const ownsPart = async (part: ArticleSectionPart, id: number, args: Args) => (await ownedSections(args))
        .some(section => section[part]?.id === id)
    const entryData = { authorizerData: ruleData }
    const imageData = {
        authorizerData: async (args: Args & { data: { imageId?: number } }) => ({
            ...await ruleData(args),
            ...await linkedImageRuleData(args),
        }),
    }

    return {
        internal: internalArticleOperations(maxNameLength),
        update: articleOperations.update.implement(article.update, { ...entryData, ownershipCheck: ownsArticle }),
        addSection: articleOperations.addSection.implement(article.addSection, {
            ...entryData,
            ownershipCheck: ownsArticle,
        }),
        reorderSections: articleOperations.reorderSections.implement(article.reorderSections, {
            ...entryData,
            ownershipCheck: ownsArticle,
        }),
        coverImage: cmsImageOperations.update.implement(article.coverImage, {
            ...imageData,
            ownershipCheck: async args => (await ownedArticles(args))
                .some(owned => owned.coverImage.id === args.params.cmsImageId),
        }),
        articleSections: {
            update: articleSectionOperations.update.implement(articleSections.update, {
                ...entryData,
                ownershipCheck: ownsSection,
            }),
            addPart: articleSectionOperations.addPart.implement(articleSections.addPart, {
                ...entryData,
                ownershipCheck: ownsSection,
            }),
            removePart: articleSectionOperations.removePartInArticle.implement(articleSections.removePart, {
                ...entryData,
                ownershipCheck: ownsSection,
            }),
            cmsParagraph: cmsParagraphOperations.updateContent.implement(articleSections.cmsParagraph, {
                ...entryData,
                ownershipCheck: args => ownsPart('cmsParagraph', args.params.paragraphId, args),
            }),
            cmsImage: cmsImageOperations.update.implement(articleSections.cmsImage, {
                ...imageData,
                ownershipCheck: args => ownsPart('cmsImage', args.params.cmsImageId, args),
            }),
            cmsLink: cmsLinkOperations.update.implement(articleSections.cmsLink, {
                ...entryData,
                ownershipCheck: args => ownsPart('cmsLink', args.params.linkId, args),
            }),
        },
    } as const
}

function implementArticleOperationsByAuthorizer<const ImplementationParamsSchema extends z.ZodTypeAny>(
    { maxNameLength, ...updateConfig }: UpdateConfig<ImplementationParamsSchema> & { maxNameLength: number },
) {
    return {
        internal: internalArticleOperations(maxNameLength),
        ...implementUpdateArticleOperations(updateConfig),
    } as const
}

function internalArticleOperations(maxNameLength: number) {
    return {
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
        readonly article: ImplementedArticle<
            UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SpecialCmsRule, CoverImageRule, undefined
        > & { readonly coverImage: AsksForLinkedImage<CoverImageRule> },
        readonly articleSections: ImplementedArticleSections<
            SectionUpdateMark, AddPartMark, RemovePartMark, ParagraphMark, ImageMark, LinkMark, SpecialCmsRule, ImageRule,
            undefined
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

/** An owner's implementation of `articleContract`, on a key of its contract. */
type ImplementedArticle<
    UpdateMark,
    AddSectionMark,
    ReorderSectionsMark,
    CoverImageMark,
    EntryRule extends Rule,
    ImageRule extends Rule,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
> = {
    readonly update: ImplementedEntry<ArticleContract['update'], UpdateMark, EntryRule, ImplementationParamsSchema>,
    readonly addSection: ImplementedEntry<
        ArticleContract['addSection'], AddSectionMark, EntryRule, ImplementationParamsSchema
    >,
    readonly reorderSections: ImplementedEntry<
        ArticleContract['reorderSections'], ReorderSectionsMark, EntryRule, ImplementationParamsSchema
    >,
    readonly coverImage: ImplementedEntry<
        ArticleContract['coverImage'], CoverImageMark, ImageRule, ImplementationParamsSchema
    >,
}

/** An owner's implementation of `articleSectionContract` for the sections of its articles. */
type ImplementedArticleSections<
    UpdateMark,
    AddPartMark,
    RemovePartMark,
    ParagraphMark,
    ImageMark,
    LinkMark,
    EntryRule extends Rule,
    ImageRule extends Rule,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
> = {
    readonly update: ImplementedEntry<ArticleSectionContract['update'], UpdateMark, EntryRule, ImplementationParamsSchema>,
    readonly addPart: ImplementedEntry<
        ArticleSectionContract['addPart'], AddPartMark, EntryRule, ImplementationParamsSchema
    >,
    readonly removePart: ImplementedEntry<
        ArticleSectionContract['removePart'], RemovePartMark, EntryRule, ImplementationParamsSchema
    >,
    readonly cmsParagraph: ImplementedEntry<
        ArticleSectionContract['cmsParagraph'], ParagraphMark, EntryRule, ImplementationParamsSchema
    >,
    readonly cmsImage: ImplementedEntry<
        ArticleSectionContract['cmsImage'], ImageMark, ImageRule, ImplementationParamsSchema
    >,
    readonly cmsLink: ImplementedEntry<ArticleSectionContract['cmsLink'], LinkMark, EntryRule, ImplementationParamsSchema>,
}

/** The owner as the implementation takes it, with the image rules as `LinkedImageRule`s, once checked by the overload. */
type ImplementedSpecialArticleOwner<
    ReadMark, UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SectionUpdateMark, AddPartMark,
    RemovePartMark, ParagraphMark, ImageMark, LinkMark,
> = {
    readonly read: ContractEntry<ReadMark, undefined, undefined, SpecialCmsRule> & ImplementingNothing,
    readonly article: ImplementedArticle<
        UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SpecialCmsRule, LinkedImageRule, undefined
    >,
    readonly articleSections: ImplementedArticleSections<
        SectionUpdateMark, AddPartMark, RemovePartMark, ParagraphMark, ImageMark, LinkMark, SpecialCmsRule,
        LinkedImageRule, undefined
    >,
}

/** The owner of articles as the implementation takes it, its rules checked by the overload. */
type OwnedArticleOwner<
    ImplementationParamsSchema extends z.ZodTypeAny,
    UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, SectionUpdateMark, AddPartMark, RemovePartMark,
    ParagraphMark, ImageMark, LinkMark,
> = {
    readonly article: ImplementedArticle<
        UpdateMark, AddSectionMark, ReorderSectionsMark, CoverImageMark, Rule, Rule, ImplementationParamsSchema
    >,
    readonly articleSections: ImplementedArticleSections<
        SectionUpdateMark, AddPartMark, RemovePartMark, ParagraphMark, ImageMark, LinkMark, Rule, Rule,
        ImplementationParamsSchema
    >,
}

type OwnedArticleOptions<ImplementationParamsSchema extends z.ZodTypeAny, EntryRuleData extends object> = {
    maxNameLength: number,
    ownedArticles: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<OwnedArticle[]>,
    ruleData: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<EntryRuleData>,
}

/**
 * The images' rule is given the data of the article's rule and the linked image's collection, and
 * must ask for the collection, or it would let any image be linked.
 */
type ImageRuleTakes<EntryRule extends Rule, ImageRule extends Rule> =
    'linkedImageCollection' extends keyof RuleData<ImageRule>
        ? RuleData<EntryRule> & LinkedImageRuleData extends RuleData<ImageRule>
            ? unknown
            : { readonly 'the image rule needs no more than the article rule and linkedImageCollection': never }
        : { readonly 'the image rule asks for linkedImageCollection, as cmsImageAuth.updateRule does': never }
