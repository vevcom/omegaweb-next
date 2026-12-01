import '@ow-server-only'
import { cmsLinkOperations } from './operations'
import { cmsLinkSchemas } from './schemas'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import type { cmsLinkContract } from './contract'
import type { SpecialCmsRule } from '@/services/cms/types'
import type { ImplementedEntry } from '@/services/serviceContract'
import type { SpecialCmsLink } from '@/prisma-generated-pn-types'

/**
 * The operations of the special links one service owns, from its implementation of
 * `cmsLinkContract`. `specials` is the ownership check, so the owner never writes one: no
 * operation here reaches a link that is not one of them. A special link is created with
 * placeholder text when first read.
 */
export function implementSpecialCmsLinks<ReadMark, UpdateMark>(
    links: ImplementedSpecialCmsLinks<ReadMark, UpdateMark>,
    { specials }: { specials: readonly SpecialCmsLink[] },
) {
    return {
        specials,

        internal: {
            read: defineSubOperation({
                paramsSchema: () => cmsLinkSchemas.params.readSpecial,
                operation: () => ({ params }) => {
                    if (!specials.includes(params.special)) {
                        throw new ServiceError('BAD PARAMETERS', `${params.special} is not a link of this service`)
                    }
                    return cmsLinkOperations.readSpecial.internalCall({ params })
                },
            }),
        },

        read: cmsLinkOperations.readSpecial.implement(links.read, {
            ownershipCheck: ({ params }) => specials.includes(params.special),
        }),

        update: cmsLinkOperations.update.implement(links.update, {
            ownershipCheck: ({ params }) => cmsLinkOperations.isSpecial.internalCall({
                params: { linkId: params.linkId, special: [...specials] },
            }),
        }),
    } as const
}

/** An owner's implementation of `cmsLinkContract`, on a key of its contract. */
type ImplementedSpecialCmsLinks<ReadMark, UpdateMark> = {
    readonly read: ImplementedEntry<typeof cmsLinkContract.read, ReadMark, SpecialCmsRule, undefined>,
    readonly update: ImplementedEntry<typeof cmsLinkContract.update, UpdateMark, SpecialCmsRule, undefined>,
}
