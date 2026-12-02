import '@ow-server-only'
import { articleSectionOperations } from './operations'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { cmsImageOperations } from '@/cms/images/operations'
import { cmsLinkOperations } from '@/cms/links/operations'
import type { articleSectionContract } from './contract'
import type { articleSectionSchemas } from './schemas'
import type { ArticleSectionPart } from './types'
import type { LinkedImageRuleData } from '@/cms/images/auth'
import type { z } from 'zod'
import type { ArgsAuthGetterAndOwnershipCheck, PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Awaitable } from '@/lib/awaitable'
import type { ImplementedEntry, Rule, RuleData } from '@/services/serviceContract'

/**
 * The operations of the article sections a service owns outside any article, from its
 * implementation of `articleSectionContract`, with one rule for the entries and one for the image,
 * and `ruleData`, the data of the entries' rule, which the image's rule is given with the linked
 * image's collection. The owner creates a section in the transaction that writes its own row and
 * destroys it after that row, both through `internal`. Such a section stays when its last part is
 * removed.
 */
export function implementArticleSectionOperations<
    EntryRule extends Rule,
    ImageRule extends Rule,
    ImplementationParamsSchema extends z.ZodTypeAny,
    Marks extends ArticleSectionMarks,
>(
    section: ImplementedArticleSection<EntryRule, ImageRule, ImplementationParamsSchema, Marks>,
    options: OwnedSectionOptions<ImplementationParamsSchema, RuleData<NoInfer<EntryRule>>>
        & ImageRuleTakes<NoInfer<EntryRule>, NoInfer<ImageRule>>,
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
 * part does. Each runs its entry's rule, with `ruleData`, and `beforeRun` after the rule and the
 * ownership check.
 */
export function implementSections<
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends ArticleSectionMarks,
>(
    section: ImplementedArticleSection<Rule, Rule, ImplementationParamsSchema, Marks>,
    { ownedSections, ruleData, beforeRun, removePart }: SectionOptions<ImplementationParamsSchema>,
) {
    type Args = OwnerArgs<ImplementationParamsSchema>
    const ownsSection = async (args: Args & { params: ArticleSectionAddress }) => (
        isOwnedSection(await ownedSections(args), args.params)
    )
    const ownsPart = async (part: ArticleSectionPart, id: number, args: Args) => (await ownedSections(args))
        .some(owned => owned[part]?.id === id)
    const entry = { authorizerData: ruleData, beforeRun }
    const image = {
        authorizerData: async (args: Args & { data: { imageId?: number } }) => ({
            ...await ruleData(args),
            ...await linkedImageRuleData(args),
        }),
        beforeRun,
    }

    return {
        update: articleSectionOperations.update.implement(section.update, { ...entry, ownershipCheck: ownsSection }),
        addPart: articleSectionOperations.addPart.implement(section.addPart, { ...entry, ownershipCheck: ownsSection }),
        removePart: removePart.implement(section.removePart, { ...entry, ownershipCheck: ownsSection }),
        cmsParagraph: cmsParagraphOperations.updateContent.implement(section.cmsParagraph, {
            ...entry,
            ownershipCheck: args => ownsPart('cmsParagraph', args.params.paragraphId, args),
        }),
        cmsImage: cmsImageOperations.update.implement(section.cmsImage, {
            ...image,
            ownershipCheck: args => ownsPart('cmsImage', args.params.cmsImageId, args),
        }),
        cmsLink: cmsLinkOperations.update.implement(section.cmsLink, {
            ...entry,
            ownershipCheck: args => ownsPart('cmsLink', args.params.linkId, args),
        }),
    } as const
}

/** The collection of the image an update links in, for the rule `cmsImageAuth.updateRule` made. */
export async function linkedImageRuleData({ prisma, data }: {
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
    if (address.articleSectionId !== undefined) return sections.some(owned => owned.id === address.articleSectionId)
    return sections.some(owned => owned.name === address.articleSectionName)
}

/** What the ownership checks read of a section the owner owns. */
export type OwnedSection = { id: number, name: string } & Record<ArticleSectionPart, { id: number } | null>

type ArticleSectionAddress = z.infer<typeof articleSectionSchemas.params.update>

/** What the owner's rule, its own data and its check are given: its implementation params and the client. */
export type OwnerArgs<ImplementationParamsSchema extends z.ZodTypeAny | undefined> =
    ArgsAuthGetterAndOwnershipCheck<false, undefined, undefined, ImplementationParamsSchema>

type ArticleSectionContract = typeof articleSectionContract
type ArticleSectionKey = Exclude<keyof ArticleSectionContract, 'implement'>
export type ArticleSectionMarks = Record<ArticleSectionKey, unknown>

/**
 * An owner's implementation of `articleSectionContract`, on a key of its contract or under its
 * article's `sections`, with a rule for the image and one for every other entry. Each entry keeps
 * its own mark, and the rules and the implementation params are read from `update` and `cmsImage`,
 * since they are not inferred through the marks.
 */
export type ImplementedArticleSection<
    EntryRule extends Rule,
    ImageRule extends Rule,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    Marks extends ArticleSectionMarks,
> =
    & {
        readonly [Key in keyof Marks]: ImplementedEntry<
            ArticleSectionContract[Key & ArticleSectionKey],
            Marks[Key],
            Key extends 'cmsImage' ? ImageRule : EntryRule,
            ImplementationParamsSchema
        >
    }
    & {
        readonly update: { readonly authorizer: EntryRule, readonly implementationParams: ImplementationParamsSchema },
        readonly cmsImage: { readonly authorizer: ImageRule },
    }

type OwnedSectionOptions<ImplementationParamsSchema extends z.ZodTypeAny, EntryRuleData extends object> = {
    ownedSections: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<OwnedSection[]>,
    ruleData: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<EntryRuleData>,
    /** Refuses every operation after its rule and its ownership check, such as for a group that is pensioned. */
    beforeRun?: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<void>,
}

type SectionOptions<ImplementationParamsSchema extends z.ZodTypeAny | undefined> = {
    ownedSections: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<OwnedSection[]>,
    ruleData: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<object>,
    beforeRun?: (args: OwnerArgs<ImplementationParamsSchema>) => Awaitable<void>,
    removePart: typeof articleSectionOperations.removePartKeepingSection,
}

/**
 * The images' rule is given the data of the entries' rule and the linked image's collection, and
 * must ask for the collection, or it would let any image be linked.
 */
export type ImageRuleTakes<EntryRule extends Rule, ImageRule extends Rule> =
    'linkedImageCollection' extends keyof RuleData<ImageRule>
        ? RuleData<EntryRule> & LinkedImageRuleData extends RuleData<ImageRule>
            ? unknown
            : { readonly 'the image rule needs no more than the entry rule and linkedImageCollection': never }
        : { readonly 'the image rule asks for linkedImageCollection, as cmsImageAuth.updateRule does': never }
