import '@ow-server-only'
import { cmsParagraphOperations } from './operations'
import { cmsParagraphSchemas } from './schemas'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import type { cmsParagraphContract } from './contract'
import type { SpecialCmsRule } from '@/services/cms/types'
import type { ImplementedEntry } from '@/services/serviceContract'
import type { SpecialCmsParagraph } from '@/prisma-generated-pn-types'

/**
 * The operations of the special paragraphs one service owns, from its implementation of
 * `cmsParagraphContract`. `specials` is the ownership check, so the owner never writes one: no
 * operation here reaches a paragraph that is not one of them. A special paragraph is created empty
 * when first read.
 */
export function implementSpecialCmsParagraphs<ReadMark, UpdateContentMark>(
    paragraphs: ImplementedSpecialCmsParagraphs<ReadMark, UpdateContentMark>,
    { specials }: { specials: readonly SpecialCmsParagraph[] },
) {
    return {
        specials,
        internal: internalOf(specials),

        read: cmsParagraphOperations.readSpecial.implement(paragraphs.read, {
            ownershipCheck: ({ params }) => specials.includes(params.special),
        }),

        updateContent: cmsParagraphOperations.updateContent.implement(paragraphs.updateContent, {
            ownershipCheck: ({ params }) => isOneOf(specials, params.paragraphId),
        }),
    } as const
}

/** An owner's implementation of `cmsParagraphContract`, on a key of its contract. */
type ImplementedSpecialCmsParagraphs<ReadMark, UpdateContentMark> = {
    readonly read: ImplementedEntry<typeof cmsParagraphContract.read, ReadMark, SpecialCmsRule, undefined>,
    readonly updateContent: ImplementedEntry<
        typeof cmsParagraphContract.updateContent, UpdateContentMark, SpecialCmsRule, undefined
    >,
}

function internalOf(specials: readonly SpecialCmsParagraph[]) {
    return {
        read: defineSubOperation({
            paramsSchema: () => cmsParagraphSchemas.params.readSpecial,
            operation: () => ({ params }) => {
                if (!specials.includes(params.special)) {
                    throw new ServiceError('BAD PARAMETERS', `${params.special} is not a paragraph of this service`)
                }
                return cmsParagraphOperations.readSpecial.internalCall({ params })
            },
        }),
    }
}

function isOneOf(specials: readonly SpecialCmsParagraph[], paragraphId: number) {
    return cmsParagraphOperations.isSpecial.internalCall({ params: { paragraphId, special: [...specials] } })
}
