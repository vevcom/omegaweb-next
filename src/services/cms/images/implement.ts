import '@ow-server-only'
import { cmsImageOperations } from './operations'
import { cmsImageContract } from './contract'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import type { LinkedImageRuleData } from './auth'
import type { SpecialCmsRule } from '@/services/cms/types'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { ImplementedEntry } from '@/services/serviceContract'
import type { SpecialCmsImage } from '@/prisma-generated-pn-types'

/**
 * The operations of the special cms images one service owns, from its implementation of
 * `cmsImageContract`. `specials` is the ownership check, so the owner never writes one: no
 * operation here reaches a cms image that is not one of them. A special cms image is created
 * without an image when first read.
 */
export function implementSpecialCmsImages<ReadMark, UpdateMark, UpdateRule extends LinkedImageRule>(
    images: ImplementedSpecialCmsImages<ReadMark, UpdateMark, UpdateRule> & AsksForLinkedImage<UpdateRule>,
    { specials }: { specials: readonly SpecialCmsImage[] },
) {
    const update: ImplementedEntry<typeof cmsImageContract.update, UpdateMark, LinkedImageRule, undefined> = images.update
    return {
        specials,

        internal: {
            read: defineSubOperation(cmsImageContract.read, {
                operation: ({ params }) => {
                    if (!specials.includes(params.special)) {
                        throw new ServiceError('BAD PARAMETERS', `${params.special} is not a cms image of this service`)
                    }
                    return cmsImageOperations.readSpecial.internalCall({ params })
                },
            }),
        },

        read: cmsImageOperations.readSpecial.implement(images.read, {
            ownershipCheck: ({ params }) => specials.includes(params.special),
        }),

        update: cmsImageOperations.update.implement(update, {
            authorizerData: linkedImageAuthorizerData,
            ownershipCheck: ({ params }) => cmsImageOperations.isSpecial.internalCall({
                params: { cmsImageId: params.cmsImageId, special: [...specials] },
            }),
        }),
    } as const
}

/** The collection of the image an update links in, for the authorizer `cmsImageAuth.updateRule` made. */
export async function linkedImageAuthorizerData({ prisma, data }: {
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

/** An owner's implementation of `cmsImageContract`, on a key of its contract. */
type ImplementedSpecialCmsImages<ReadMark, UpdateMark, UpdateRule extends LinkedImageRule> = {
    readonly read: ImplementedEntry<typeof cmsImageContract.read, ReadMark, SpecialCmsRule, undefined>,
    readonly update: ImplementedEntry<typeof cmsImageContract.update, UpdateMark, UpdateRule, undefined>,
}

/** The rule of an owner's update, made with `cmsImageAuth.updateRule`, which needs the linked image's collection. */
export type LinkedImageRule = RequireBuilder<LinkedImageRuleData, never, UserGuaranteeOption, UserGuaranteeOption>

/**
 * A rule that needs less data would also be taken as a `LinkedImageRule`, and would let any image
 * be linked, so the update's rule must still ask for the collection.
 */
export type AsksForLinkedImage<UpdateRule extends LinkedImageRule> =
    'linkedImageCollection' extends UpdateRule['missingData']
        ? unknown
        : { readonly 'the update rule asks for linkedImageCollection, as cmsImageAuth.updateRule does': never }
