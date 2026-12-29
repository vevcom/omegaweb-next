import '@ow-server-only'
import { cmsImageOperations } from './operations'
import { cmsImageContract } from './contract'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError, Smorekopp } from '@/services/error'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import type { LinkedImageAuthorizerData } from './auth'
import type { SpecialCmsAuthorizer } from '@/services/cms/types'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'
import type { ArgsAuthGetterAndOwnershipCheck, PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { AnyEntryAuthorizer, EntryAuthorizerData, ImplementedEntry } from '@/services/serviceContract'
import type { SpecialCmsImage } from '@/prisma-generated-pn-types'
import type { Awaitable } from '@/lib/awaitable'
import type { z } from 'zod'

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
    const isOneOfSpecials = ({ params }: { params: { cmsImageId: number } }) => cmsImageOperations.isSpecial.internalCall({
        params: { cmsImageId: params.cmsImageId, special: [...specials] },
    })
    return {
        specials,

        internal: {
            read: defineSubOperation(cmsImageContract.read, {
                read: true,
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

        update: implementCmsImageUpdate(update, { authorizerData: () => ({}), ownershipCheck: isOneOfSpecials }),
    } as const
}

/**
 * The update of the cms images a service owns, from its implementation of `cmsImageContract.update`, whose authorizer
 * is made with `cmsImageAuth.updateAuthorizer`. `authorizerData` is the data of the owner's own authorizer alone. The
 * linked image's collection is read here.
 */
export function implementCmsImageUpdate<
    Mark,
    UpdateAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
>(
    entry: ImplementedEntry<typeof cmsImageContract.update, Mark, UpdateAuthorizer, ImplementationParamsSchema>,
    { authorizerData, ownershipCheck }: {
        authorizerData: (
            args: UpdateArgs<ImplementationParamsSchema>
        ) => Awaitable<OwnersOwnData<UpdateAuthorizer> & { session?: never }>,
        ownershipCheck: (args: UpdateArgs<ImplementationParamsSchema>) => Awaitable<boolean>,
    },
) {
    const entryOfAny: ImplementedEntry<
        typeof cmsImageContract.update, Mark, AnyEntryAuthorizer, ImplementationParamsSchema
    > = entry
    return cmsImageOperations.update.implement(entryOfAny, {
        authorizerData: async args => ({
            ...await authorizerData(args),
            ...await linkedImageAuthorizerData(args, () => ownershipCheck(args)),
        }),
        ownershipCheck,
    })
}

/**
 * The collection of the image an update links in, for the authorizer `cmsImageAuth.updateAuthorizer` made. It is read
 * before the caller is judged, so an id that is not there is no error here, but refused by the authorizer after the
 * owner's own. The update's `ownershipCheck` is given here too, for the refusal to speak of the cms image before the
 * linked one. It decides the words alone: whether the image may be linked is the authorizer's to say either way.
 */
async function linkedImageAuthorizerData(
    { prisma, data: { imageId } }: { prisma: PrismaPossibleTransaction<false>, data: { imageId?: number } },
    ownershipCheck: () => Awaitable<boolean>,
): Promise<LinkedImageAuthorizerData> {
    if (imageId === undefined) return { linkedImageCollection: null }

    const collection = await cmsImageOperations.readCollectionOfLinkedImage.internalCall({ prisma, params: { imageId } })
    if (!await passes(ownershipCheck)) {
        return { linkedImageCollection: { collection, refusal: 'CMS-bildet finnes ikke, eller hører ikke til her' } }
    }
    const refusal = collection
        ? 'Du kan bare bruke bilder fra samlinger du administrerer'
        : `Fant ikke bildet med ID ${imageId}`
    return { linkedImageCollection: { collection, refusal } }
}

/** Whether the check lets the update through. Some refuse what is not there by not finding it. */
async function passes(ownershipCheck: () => Awaitable<boolean>) {
    try {
        return await ownershipCheck()
    } catch (error) {
        const notFound = error instanceof Smorekopp
            ? error.errorCode === 'NOT FOUND'
            : error instanceof PrismaClientKnownRequestError && error.code === 'P2025'
        if (notFound) return false
        throw error
    }
}

type UpdateArgs<ImplementationParamsSchema extends z.ZodTypeAny | undefined> = ArgsAuthGetterAndOwnershipCheck<
    false,
    typeof cmsImageContract.update.params,
    typeof cmsImageContract.update.data,
    ImplementationParamsSchema
>

/** What the owner's own authorizer needs, which `cmsImageAuth.updateAuthorizer` wrapped. */
type OwnersOwnData<UpdateAuthorizer extends AnyEntryAuthorizer> =
    Omit<EntryAuthorizerData<UpdateAuthorizer>, keyof LinkedImageAuthorizerData>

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
