import { dynamicImageAuth } from '@/services/images/dynamic/auth'
import { specialImagePanelAuth } from '@/services/images/specialPanels/auth'
import { Require } from '@/auth/authorizer/Require'
import type { Authorizer, UserRequiredOutOpt } from '@/auth/authorizer/Authorizer'
import type { SessionMaybeUser, UserGuaranteeOption } from '@/auth/session/Session'
import type { LanguageText } from '@/lib/languages'
import type { SpecialCollection } from '@/prisma-generated-pn-types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'
import type { RequireBuilder } from '@/auth/authorizer/Require'

type CollectionOfImage = { special: SpecialCollection | null, visibility: DoubleLevelVisibilityMatrix }

/** The data of an authorizer of the cms image update: the collection of the image it links in, null when it links none. */
export type LinkedImageAuthorizerData = { linkedImageCollection: CollectionOfImage | null }

const linkImageErrorMessage = 'Du kan bare bruke bilder fra samlinger du administrerer'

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
        .custom<LinkedImageAuthorizerData>(linksAdministratedImage, { errorMessage: linkImageErrorMessage })
}

function linksAdministratedImage(
    { session, linkedImageCollection }: { session: SessionMaybeUser } & LinkedImageAuthorizerData
) {
    return !linkedImageCollection || administratesCollection(linkedImageCollection).auth(session).authorized
}

/** An authorizer as one check, so its message is its own whichever of its branches fails. */
export function asOneCheck(authorizer: Authorizer) {
    return (
        { session }: { session: SessionMaybeUser }
    ): { success: true } | { success: false, errorMessage?: LanguageText } => {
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
