import '@ow-server-only'
import { articleSectionOperations } from './operations'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { linkedImageAuthorizerData } from '@/cms/images/implement'
import { cmsImageOperations } from '@/cms/images/operations'
import { cmsLinkOperations } from '@/cms/links/operations'
import type { articleSectionContract } from './contract'
import type { articleSectionAddressSchema } from './schemas'
import type { ArticleSectionPart } from './types'
import type { LinkedImageAuthorizerData } from '@/cms/images/auth'
import type { z } from 'zod'
import type { ArgsAuthGetterAndOwnershipCheck } from '@/services/serviceOperation'
import type { Awaitable } from '@/lib/awaitable'
import type { ImplementedEntry, AnyEntryAuthorizer, EntryAuthorizerData } from '@/services/serviceContract'

/**
 * The operations of the article sections a service owns outside any article, from its
 * implementation of `articleSectionContract`, with one authorizer for the entries and one for the image,
 * and `authorizerData`, the data of the entries' authorizer, which the image's authorizer is given with the linked
 * image's collection. The owner creates a section in the transaction that writes its own row and
 * destroys it after that row, both through `internal`. Such a section stays when its last part is
 * removed.
 */
export function implementArticleSectionOperations<
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImageAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends z.ZodTypeAny,
    Marks extends ArticleSectionMarks,
>(
    section: ImplementedArticleSection<EntryAuthorizer, ImageAuthorizer, ImplementationParamsSchema, Marks>,
    options: OwnedSectionOptions<ImplementationParamsSchema, EntryAuthorizerData<NoInfer<EntryAuthorizer>>>
        & ImageAuthorizerTakes<NoInfer<EntryAuthorizer>, NoInfer<ImageAuthorizer>>,
) {
    return {
        internal: {
            create: articleSectionOperations.create,
            destroy: articleSectionOperations.destroy,
        },
        ...implementSections(section, { ...options, removePart: articleSectionOperations.removePartKeepingSection }),
    } as const
}

/**
 * The operations of an owner's sections, those it owns outside any article and those of its
 * articles alike, which differ only in which sections are its own and in what removing the last
 * part does. Each runs its entry's authorizer, with `authorizerData`.
 */
export function implementSections<
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends ArticleSectionMarks,
>(
    section: ImplementedArticleSection<AnyEntryAuthorizer, AnyEntryAuthorizer, ImplementationParamsSchema, Marks>,
    { ownedSections, authorizerData, removePart }: SectionOptions<ImplementationParamsSchema>,
) {
    type Args = OwnerArgs<ImplementationParamsSchema>
    const ownsSection = async (args: Args & { params: ArticleSectionAddress }) => (
        isOwnedSection(await ownedSections(args), args.params)
    )
    const ownsPart = async (part: ArticleSectionPart, id: number, args: Args) => (await ownedSections(args))
        .some(owned => owned[part]?.id === id)
    const entry = { authorizerData }
    const ownsImage = (args: Args & { params: { cmsImageId: number } }) => ownsPart('cmsImage', args.params.cmsImageId, args)

    return {
        update: articleSectionOperations.update.implement(section.update, { ...entry, ownershipCheck: ownsSection }),
        addPart: articleSectionOperations.addPart.implement(section.addPart, { ...entry, ownershipCheck: ownsSection }),
        removePart: removePart.implement(section.removePart, { ...entry, ownershipCheck: ownsSection }),
        cmsParagraph: cmsParagraphOperations.updateContent.implement(section.cmsParagraph, {
            ...entry,
            ownershipCheck: args => ownsPart('cmsParagraph', args.params.paragraphId, args),
        }),
        cmsImage: cmsImageOperations.update.implement(section.cmsImage, {
            authorizerData: async args => ({
                ...await authorizerData(args),
                ...await linkedImageAuthorizerData(args, () => ownsImage(args)),
            }),
            ownershipCheck: ownsImage,
        }),
        cmsLink: cmsLinkOperations.update.implement(section.cmsLink, {
            ...entry,
            ownershipCheck: args => ownsPart('cmsLink', args.params.linkId, args),
        }),
    } as const
}

function isOwnedSection(sections: { id: number, name: string }[], address: ArticleSectionAddress) {
    if (address.articleSectionId !== undefined) return sections.some(owned => owned.id === address.articleSectionId)
    return sections.some(owned => owned.name === address.articleSectionName)
}

/** What the ownership checks read of a section the owner owns. */
export type OwnedSection = { id: number, name: string } & Record<ArticleSectionPart, { id: number } | null>

type ArticleSectionAddress = z.infer<typeof articleSectionAddressSchema>

/** What the owner's authorizer, its own data and its check are given: its implementation params and the client. */
export type OwnerArgs<ImplementationParamsSchema extends z.ZodTypeAny | undefined> =
    ArgsAuthGetterAndOwnershipCheck<false, undefined, undefined, ImplementationParamsSchema>

type ArticleSectionContract = typeof articleSectionContract
type ArticleSectionKey = Exclude<keyof ArticleSectionContract, 'implement'>
export type ArticleSectionMarks = Record<ArticleSectionKey, unknown>

/**
 * An owner's implementation of `articleSectionContract`, on a key of its contract or under its
 * article's `sections`, with an authorizer for the image and one for every other entry. Each entry keeps
 * its own mark, and the authorizers and the implementation params are read from `update` and `cmsImage`,
 * since they are not inferred through the marks.
 */
export type ImplementedArticleSection<
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImageAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends ArticleSectionMarks,
> =
    & {
        readonly [Key in keyof Marks]: ImplementedEntry<
            ArticleSectionContract[Key & ArticleSectionKey],
            Marks[Key],
            Key extends 'cmsImage' ? ImageAuthorizer : EntryAuthorizer,
            ImplementationParamsSchema
        >
    }
    & {
        readonly update: { readonly authorizer: EntryAuthorizer, readonly implementationParams: ImplementationParamsSchema },
        readonly cmsImage: { readonly authorizer: ImageAuthorizer },
    }

type OwnedSectionOptions<ImplementationParamsSchema extends z.ZodTypeAny, GivenAuthorizerData extends object> = {
    ownedSections: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<OwnedSection[]>,
    authorizerData: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<GivenAuthorizerData>,
}

type SectionOptions<ImplementationParamsSchema extends z.ZodTypeAny | undefined> = {
    ownedSections: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<OwnedSection[]>,
    authorizerData: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<object>,
    removePart: typeof articleSectionOperations.removePartKeepingSection,
}

/**
 * The images' authorizer is given the data of the entries' authorizer and the linked image's collection, and
 * must ask for the collection, or it would let any image be linked.
 */
export type ImageAuthorizerTakes<EntryAuthorizer extends AnyEntryAuthorizer, ImageAuthorizer extends AnyEntryAuthorizer> =
    'linkedImageCollection' extends keyof EntryAuthorizerData<ImageAuthorizer>
        ? EntryAuthorizerData<EntryAuthorizer> & LinkedImageAuthorizerData extends EntryAuthorizerData<ImageAuthorizer>
            ? unknown
            : { readonly 'the image authorizer needs no more than the entry authorizer and linkedImageCollection': never }
        : { readonly 'the image authorizer asks for linkedImageCollection, as cmsImageAuth.updateAuthorizer does': never }
