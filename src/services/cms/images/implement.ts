import '@ow-server-only'
import { cmsImageOperations } from './operations'
import { cmsImageContract } from './contract'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import type { LinkedImageAuthorizerData } from './auth'
import type { SpecialCmsAuthorizer } from '@/services/cms/types'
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
export function implementSpecialCmsImages<ReadMark, UpdateMark, UpdateAuthorizer extends LinkedImageAuthorizer>(
    images: ImplementedSpecialCmsImages<ReadMark, UpdateMark, UpdateAuthorizer> & AsksForLinkedImage<UpdateAuthorizer>,
    { specials }: { specials: readonly SpecialCmsImage[] },
) {
    const update: ImplementedEntry<
        typeof cmsImageContract.update, UpdateMark, LinkedImageAuthorizer, undefined
    > = images.update
    return {
        specials,

        internal: {
            read: defineSubOperation(cmsImageContract.read, {
                read: false,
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

/** The collection of the image an update links in, for the authorizer `cmsImageAuth.updateAuthorizer` made. */
export async function linkedImageAuthorizerData({ prisma, data }: {
    prisma: PrismaPossibleTransaction<false>,
    data: { imageId?: number },
}): Promise<LinkedImageAuthorizerData> {
    return {
        linkedImageCollection: await cmsImageOperations.readCollectionOfLinkedImage.internalCall({
            prisma,
            params: { imageId: data.imageId },
        }),
    }
}

/** An owner's implementation of `cmsImageContract`, on a key of its contract. */
type ImplementedSpecialCmsImages<ReadMark, UpdateMark, UpdateAuthorizer extends LinkedImageAuthorizer> = {
    readonly read: ImplementedEntry<typeof cmsImageContract.read, ReadMark, SpecialCmsAuthorizer, undefined>,
    readonly update: ImplementedEntry<typeof cmsImageContract.update, UpdateMark, UpdateAuthorizer, undefined>,
}

/**
 * The authorizer of an owner's update, made with `cmsImageAuth.updateAuthorizer`, which needs the linked image's collection.
 */
export type LinkedImageAuthorizer = RequireBuilder<
    LinkedImageAuthorizerData,
    never,
    UserGuaranteeOption,
    UserGuaranteeOption
>

/**
 * An authorizer that needs less data would also be taken as a `LinkedImageAuthorizer`, and would let any image
 * be linked, so the update's authorizer must still ask for the collection.
 */
export type AsksForLinkedImage<UpdateAuthorizer extends LinkedImageAuthorizer> =
    'linkedImageCollection' extends UpdateAuthorizer['missingData']
        ? unknown
        : { readonly 'the update authorizer asks for linkedImageCollection, as cmsImageAuth.updateAuthorizer does': never }
