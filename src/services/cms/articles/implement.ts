import { articleOperations } from './operations'
import { articleSchemas } from './schemas'
import { articleSectionOperations } from '@/cms/articleSections/operations'
import { implementSections, linkedImageRuleData } from '@/cms/articleSections/implement'
import { cmsImageOperations } from '@/cms/images/operations'
import { defineSubOperation } from '@/services/serviceOperation'
import type { z } from 'zod'
import type { SpecialCmsArticle } from '@/prisma-generated-pn-types'
import type { Awaitable } from '@/lib/awaitable'
import type { articleContract } from './contract'
import type {
    ArticleSectionMarks,
    ImageRuleTakes,
    ImplementedArticleSection,
    OwnedSection,
    OwnerArgs,
} from '@/cms/articleSections/implement'
import type { AsksForLinkedImage, LinkedImageRule } from '@/cms/images/implement'
import type { SpecialCmsRule } from '@/cms/types'
import type { ImplementedEntry, Rule, RuleData } from '@/services/serviceContract'

/**
 * The operations of the articles a service owns, from its implementation of `articleContract`, with
 * one rule for the entries, one for the cover image and one for the images of the sections, and
 * `ruleData`, the data of the entries' rule, which the images' rules are given with the linked
 * image's collection. They have the sub-contract's shape, the sections' under `sections`. The owner
 * creates an article in the transaction that writes its own row and destroys it after that row, both
 * through `internal`.
 */
export function implementArticleOperations<
    EntryRule extends Rule,
    CoverImageRule extends Rule,
    ImageRule extends Rule,
    ImplementationParamsSchema extends z.ZodTypeAny,
    Marks extends ArticleMarks,
    SectionMarks extends ArticleSectionMarks,
>(
    article: ImplementedArticle<EntryRule, CoverImageRule, ImageRule, ImplementationParamsSchema, Marks, SectionMarks>,
    { maxNameLength, ...options }: OwnedArticleOptions<ImplementationParamsSchema, RuleData<NoInfer<EntryRule>>>
        & ImageRuleTakes<NoInfer<EntryRule>, NoInfer<CoverImageRule>>
        & ImageRuleTakes<NoInfer<EntryRule>, NoInfer<ImageRule>>,
) {
    return {
        internal: internalArticleOperations(maxNameLength),
        ...implementArticles(article, options),
    } as const
}

/**
 * The operations of the one special article a service owns, from its implementation of
 * `articleContract`, in the shape of the sub-contract. `special` is the ownership check, so the owner
 * never writes one, and the operations only reach the article of that special, which `internal.read`
 * creates empty when it is first read. The owner makes its own read from `internal.read`, with its
 * rule.
 */
export function implementSpecialArticle<
    CoverImageRule extends LinkedImageRule,
    ImageRule extends LinkedImageRule,
    Marks extends ArticleMarks,
    SectionMarks extends ArticleSectionMarks,
>(
    article:
        & ImplementedArticle<SpecialCmsRule, CoverImageRule, ImageRule, undefined, Marks, SectionMarks>
        & AsksForLinkedImage<CoverImageRule>
        & { readonly sections: AsksForLinkedImage<ImageRule> },
    { special }: { special: SpecialCmsArticle },
) {
    const read = readSpecialArticle(special)
    return {
        special,
        internal: { read },
        ...implementArticles(article, { ownedArticles: async () => [await read.internalCall({})], ruleData: () => ({}) }),
    } as const
}

/** The operations of an owner's articles, owned or special, which differ only in which articles are its own. */
function implementArticles<
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends ArticleMarks,
    SectionMarks extends ArticleSectionMarks,
>(
    article: ImplementedArticle<Rule, Rule, Rule, ImplementationParamsSchema, Marks, SectionMarks>,
    { ownedArticles, ruleData, beforeRun }: ArticleOptions<ImplementationParamsSchema>,
) {
    type Args = OwnerArgs<ImplementationParamsSchema>
    const ownsArticle = async (args: Args & { params: { articleId: number } }) => (
        (await ownedArticles(args)).some(owned => owned.id === args.params.articleId)
    )
    const entry = { authorizerData: ruleData, beforeRun, ownershipCheck: ownsArticle }

    return {
        update: articleOperations.update.implement(article.update, entry),
        addSection: articleOperations.addSection.implement(article.addSection, entry),
        reorderSections: articleOperations.reorderSections.implement(article.reorderSections, entry),
        coverImage: cmsImageOperations.update.implement(article.coverImage, {
            authorizerData: async args => ({ ...await ruleData(args), ...await linkedImageRuleData(args) }),
            beforeRun,
            ownershipCheck: async args => (await ownedArticles(args))
                .some(owned => owned.coverImage.id === args.params.cmsImageId),
        }),
        sections: implementSections(article.sections, {
            ownedSections: async args => (await ownedArticles(args)).flatMap(owned => owned.articleSections),
            ruleData,
            beforeRun,
            removePart: articleSectionOperations.removePartInArticle,
        }),
    } as const
}

/** The operations of an owner's article, whatever its implementation params, for code that calls them for any owner. */
export type ArticleOperations = ReturnType<typeof implementArticles<z.ZodTypeAny, ArticleMarks, ArticleSectionMarks>>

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

function readSpecialArticle(special: SpecialCmsArticle) {
    return defineSubOperation({
        operation: () => () => articleOperations.readSpecial.internalCall({ params: { special } }),
    })
}

type ArticleContract = typeof articleContract
type ArticleKey = Exclude<keyof ArticleContract, 'implement' | 'sections'>
type ArticleMarks = Record<ArticleKey, unknown>

/**
 * An owner's implementation of `articleContract`, on a key of its contract, with a rule for the
 * cover image and one for every other entry of the article, and its sections under `sections`, as
 * an owner of a section alone implements them. Each entry keeps its own mark, and the rules and the
 * implementation params are read from `update` and `coverImage`, since they are not inferred through
 * the marks. The marks are inferred from every key, `sections` too, which the sections' type holds.
 * Each image's rule is read apart, since a rule that needs less data passes as one that needs more,
 * and each must still ask for the linked image's collection.
 */
type ImplementedArticle<
    EntryRule extends Rule,
    CoverImageRule extends Rule,
    ImageRule extends Rule,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends ArticleMarks,
    SectionMarks extends ArticleSectionMarks,
> =
    & {
        readonly [Key in keyof Marks]: Key extends 'sections' ? unknown : ImplementedEntry<
            ArticleContract[Key & ArticleKey],
            Marks[Key],
            Key extends 'coverImage' ? CoverImageRule : EntryRule,
            ImplementationParamsSchema
        >
    }
    & {
        readonly update: { readonly authorizer: EntryRule, readonly implementationParams: ImplementationParamsSchema },
        readonly coverImage: { readonly authorizer: CoverImageRule },
        readonly sections: ImplementedArticleSection<EntryRule, ImageRule, ImplementationParamsSchema, SectionMarks>,
    }

/** What the ownership checks read of an article the owner owns. */
type OwnedArticle = { id: number, coverImage: { id: number }, articleSections: OwnedSection[] }

type ArticleOptions<ImplementationParamsSchema extends z.ZodTypeAny | undefined> = {
    ownedArticles: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<OwnedArticle[]>,
    ruleData: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<object>,
    beforeRun?: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<void>,
}

type OwnedArticleOptions<ImplementationParamsSchema extends z.ZodTypeAny, EntryRuleData extends object> = {
    maxNameLength: number,
    ownedArticles: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<OwnedArticle[]>,
    ruleData: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<EntryRuleData>,
    /** Refuses every operation after its rule and its ownership check, such as for a group that is pensioned. */
    beforeRun?: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<void>,
}
