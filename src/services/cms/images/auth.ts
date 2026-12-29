import { dynamicImageAuth } from '@/services/images/dynamic/auth'
import { specialImagePanelAuth } from '@/services/images/specialPanels/auth'
import { Require } from '@/auth/authorizer/Require'
import type { Authorizer, UserRequiredOutOpt } from '@/auth/authorizer/Authorizer'
import type { SessionMaybeUser, UserGuaranteeOption } from '@/auth/session/Session'
import type { SpecialCollection } from '@/prisma-generated-pn-types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'
import type { RequireBuilder } from '@/auth/authorizer/Require'

type CollectionOfImage = { special: SpecialCollection | null, visibility: DoubleLevelVisibilityMatrix }

/**
 * The data of an authorizer of the cms image update: the collection of the image it links in, null when it links none.
 * An image that does not exist has no collection, and is linked by no one. `refusal` is what one who may edit the cms
 * image is told when the image is refused.
 */
export type LinkedImageAuthorizerData = {
    linkedImageCollection: { collection: CollectionOfImage | null, refusal: string } | null,
}

export const cmsImageAuth = {
    /**
     * The authorizer of every implementer of the cms image update, a const in its contract: its own authorizer for
     * the cms image, and for an image linked into it, administrating the collection the image is in,
     * which the implementer's authorizer does not cover. Its data is the owner's authorizer's and the linked image's
     * collection, null when no image is linked.
     */
    updateAuthorizer,
} as const

function updateAuthorizer<OwnerData extends object>(ownerAuthorizer: OwnerAuthorizer<OwnerData>) {
    return Require
        .custom<OwnerData>(args => asOneCheck(ownerAuthorizer.data(args))(args))
        .custom<LinkedImageAuthorizerData>(linksAdministratedImage)
}

function linksAdministratedImage(
    { session, linkedImageCollection }: { session: SessionMaybeUser } & LinkedImageAuthorizerData
): { success: true } | { success: false, errorMessage: string } {
    if (!linkedImageCollection) return { success: true }
    const { collection, refusal } = linkedImageCollection
    return collection && administratesCollection(collection).auth(session).authorized
        ? { success: true }
        : { success: false, errorMessage: refusal }
}

/** An authorizer as one check, so its message is its own whichever of its branches fails. */
export function asOneCheck(authorizer: Authorizer) {
    return ({ session }: { session: SessionMaybeUser }): { success: true } | { success: false, errorMessage?: string } => {
        const result = authorizer.auth(session)
        return result.authorized ? { success: true } : { success: false, errorMessage: result.getErrorMessage }
    }
}

/**
 * A dynamic collection is administrated by its admin level, or IMAGE_ADMIN as everywhere, and a
 * special one by whoever passes the panel auth of the service owning it.
 */
function administratesCollection(collection: CollectionOfImage): Authorizer<UserRequiredOutOpt, object | undefined> {
    return collection.special
        ? specialImagePanelAuth[collection.special]
        : dynamicImageAuth.imageCollection.updateCollection.data({ visibility: collection.visibility })
}

/** An owner's authorizer, which may still need data of its own. */
export type OwnerAuthorizer<OwnerData extends object> = RequireBuilder<
    OwnerData,
    never,
    UserGuaranteeOption,
    UserGuaranteeOption
>
