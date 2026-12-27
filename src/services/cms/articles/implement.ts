import { articleOperations } from './operations'
import { articleInternalContract } from './contract'
import { articleSectionOperations } from '@/cms/articleSections/operations'
import { implementSections } from '@/cms/articleSections/implement'
import { linkedImageAuthorizerData } from '@/cms/images/implement'
import { cmsImageOperations } from '@/cms/images/operations'
import { defineSubOperation } from '@/services/serviceOperation'
import type { z } from 'zod'
import type { SpecialCmsArticle } from '@/prisma-generated-pn-types'
import type { Awaitable } from '@/lib/awaitable'
import type { articleContract } from './contract'
import type {
    ArticleSectionMarks,
    ImageAuthorizerTakes,
    ImplementedArticleSection,
    OwnedSection,
    OwnerArgs,
} from '@/cms/articleSections/implement'
import type { AsksForLinkedImage, LinkedImageAuthorizer } from '@/cms/images/implement'
import type { SpecialCmsAuthorizer } from '@/cms/types'
import type { ImplementedEntry, AnyEntryAuthorizer, EntryAuthorizerData } from '@/services/serviceContract'

/**
 * The operations of the articles a service owns, from its implementation of `articleContract`, with
 * one authorizer for the entries, one for the cover image and one for the images of the sections, and
 * `authorizerData`, the data of the entries' authorizer, which the images' authorizers are given with the linked
 * image's collection. They have the sub-contract's shape, the sections' under `sections`. The owner
 * creates an article in the transaction that writes its own row and destroys it after that row, both
 * through `internal`.
 */
export function implementArticleOperations<
    EntryAuthorizer extends AnyEntryAuthorizer,
    CoverImageAuthorizer extends AnyEntryAuthorizer,
    ImageAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends z.ZodTypeAny,
    Marks extends ArticleMarks,
    SectionMarks extends ArticleSectionMarks,
>(
    article: ImplementedArticle<
        EntryAuthorizer, CoverImageAuthorizer, ImageAuthorizer, ImplementationParamsSchema, Marks, SectionMarks
    >,
    options: OwnedArticleOptions<ImplementationParamsSchema, EntryAuthorizerData<NoInfer<EntryAuthorizer>>>
        & ImageAuthorizerTakes<NoInfer<EntryAuthorizer>, NoInfer<CoverImageAuthorizer>>
        & ImageAuthorizerTakes<NoInfer<EntryAuthorizer>, NoInfer<ImageAuthorizer>>,
) {
    return {
        internal: {
            create: articleOperations.create,
            update: articleOperations.update,
            destroy: articleOperations.destroy,
        },
        ...implementArticles(article, options),
    } as const
}

/**
 * The operations of the one special article a service owns, from its implementation of
 * `articleContract`, in the shape of the sub-contract. `special` is the ownership check, so the owner
 * never writes one, and the operations only reach the article of that special, which `internal.read`
 * creates empty when it is first read. The owner makes its own read from `internal.read`, with its
 * authorizer.
 */
export function implementSpecialArticle<
    CoverImageAuthorizer extends LinkedImageAuthorizer,
    ImageAuthorizer extends LinkedImageAuthorizer,
    Marks extends ArticleMarks,
    SectionMarks extends ArticleSectionMarks,
>(
    article:
        & ImplementedArticle<SpecialCmsAuthorizer, CoverImageAuthorizer, ImageAuthorizer, undefined, Marks, SectionMarks>
        & AsksForLinkedImage<CoverImageAuthorizer>
        & { readonly sections: AsksForLinkedImage<ImageAuthorizer> },
    { special }: { special: SpecialCmsArticle },
) {
    const read = readSpecialArticle(special)
    return {
        special,
        internal: { read },
        ...implementArticles(article, {
            ownedArticles: async () => [await read.internalCall({})],
            authorizerData: () => ({}),
        }),
    } as const
}

/** The operations of an owner's articles, owned or special, which differ only in which articles are its own. */
function implementArticles<
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends ArticleMarks,
    SectionMarks extends ArticleSectionMarks,
>(
    article: ImplementedArticle<
        AnyEntryAuthorizer, AnyEntryAuthorizer, AnyEntryAuthorizer, ImplementationParamsSchema, Marks, SectionMarks
    >,
    { ownedArticles, authorizerData }: ArticleOptions<ImplementationParamsSchema>,
) {
    type Args = OwnerArgs<ImplementationParamsSchema>
    const ownsArticle = async (args: Args & { params: { articleId: number } }) => (
        (await ownedArticles(args)).some(owned => owned.id === args.params.articleId)
    )
    const ownsCoverImage = async (args: Args & { params: { cmsImageId: number } }) => (
        (await ownedArticles(args)).some(owned => owned.coverImage.id === args.params.cmsImageId)
    )
    const entry = { authorizerData, ownershipCheck: ownsArticle }

    return {
        update: articleOperations.update.implement(article.update, entry),
        addSection: articleOperations.addSection.implement(article.addSection, entry),
        reorderSections: articleOperations.reorderSections.implement(article.reorderSections, entry),
        coverImage: cmsImageOperations.update.implement(article.coverImage, {
            authorizerData: async args => ({
                ...await authorizerData(args),
                ...await linkedImageAuthorizerData(args, () => ownsCoverImage(args)),
            }),
            ownershipCheck: ownsCoverImage,
        }),
        sections: implementSections(article.sections, {
            ownedSections: async args => (await ownedArticles(args)).flatMap(owned => owned.articleSections),
            authorizerData,
            removePart: articleSectionOperations.removePartInArticle,
        }),
    } as const
}

/** The operations of an owner's article, whatever its implementation params, for code that calls them for any owner. */
export type ArticleOperations = ReturnType<typeof implementArticles<z.ZodTypeAny, ArticleMarks, ArticleSectionMarks>>

function readSpecialArticle(special: SpecialCmsArticle) {
    return defineSubOperation(articleInternalContract.readOwnSpecial, {
        read: true,
        operation: ({ prisma }) => articleOperations.readSpecial.internalCall({ prisma, params: { special } }),
    })
}

type ArticleContract = typeof articleContract
type ArticleKey = Exclude<keyof ArticleContract, 'implement' | 'sections'>
type ArticleMarks = Record<ArticleKey, unknown>

/**
 * An owner's implementation of `articleContract`, on a key of its contract, with an authorizer for the
 * cover image and one for every other entry of the article, and its sections under `sections`, as
 * an owner of a section alone implements them. Each entry keeps its own mark, and the authorizers and the
 * implementation params are read from `update` and `coverImage`, since they are not inferred through
 * the marks. The marks are inferred from every key, `sections` too, which the sections' type holds.
 * Each image's authorizer is read apart, since an authorizer that needs less data passes as one that needs more,
 * and each must still ask for the linked image's collection.
 */
type ImplementedArticle<
    EntryAuthorizer extends AnyEntryAuthorizer,
    CoverImageAuthorizer extends AnyEntryAuthorizer,
    ImageAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends ArticleMarks,
    SectionMarks extends ArticleSectionMarks,
> =
    & {
        readonly [Key in keyof Marks]: Key extends 'sections' ? unknown : ImplementedEntry<
            ArticleContract[Key & ArticleKey],
            Marks[Key],
            Key extends 'coverImage' ? CoverImageAuthorizer : EntryAuthorizer,
            ImplementationParamsSchema
        >
    }
    & {
        readonly update: { readonly authorizer: EntryAuthorizer, readonly implementationParams: ImplementationParamsSchema },
        readonly coverImage: { readonly authorizer: CoverImageAuthorizer },
        readonly sections: ImplementedArticleSection<
            EntryAuthorizer, ImageAuthorizer, ImplementationParamsSchema, SectionMarks
        >,
    }

/** What the ownership checks read of an article the owner owns. */
type OwnedArticle = { id: number, coverImage: { id: number }, articleSections: OwnedSection[] }

type ArticleOptions<ImplementationParamsSchema extends z.ZodTypeAny | undefined> = {
    ownedArticles: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<OwnedArticle[]>,
    authorizerData: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<object>,
}

type OwnedArticleOptions<ImplementationParamsSchema extends z.ZodTypeAny, GivenAuthorizerData extends object> = {
    ownedArticles: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<OwnedArticle[]>,
    authorizerData: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<GivenAuthorizerData>,
}
