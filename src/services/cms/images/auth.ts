import { dynamicImageAuth } from '@/services/images/dynamic/auth'
import { specialImagePanelAuth } from '@/services/images/specialPanels/auth'
import { Require } from '@/auth/authorizer/Require'
import type { Authorizer, UserRequiredOutOpt } from '@/auth/authorizer/Authorizer'
import type { SessionMaybeUser, UserGuaranteeOption } from '@/auth/session/Session'
import type { SpecialCollection } from '@/prisma-generated-pn-types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'
import type { RequireBuilder } from '@/auth/authorizer/Require'

type CollectionOfImage = { special: SpecialCollection | null, visibility: DoubleLevelVisibilityMatrix }

/** The data of a rule of the cms image update: the collection of the image it links in, null when it links none. */
export type LinkedImageRuleData = { linkedImageCollection: CollectionOfImage | null }

const linkImageErrorMessage = 'Du kan bare bruke bilder fra samlinger du administrerer'

export const cmsImageAuth = {
    /**
     * The rule of every implementer of the cms image update, a const in its contract: its own rule for
     * the cms image, and for an image linked into it, administrating the collection the image is in,
     * which the implementer's rule does not cover. Its data is the owner's rule's and the linked image's
     * collection, null when no image is linked.
     */
    updateRule,
} as const

function updateRule<OwnerData extends object>(ownerRule: OwnerRule<OwnerData>) {
    return Require
        .custom<OwnerData>(args => asOneCheck(ownerRule.data(args))(args))
        .custom<LinkedImageRuleData>(linksAdministratedImage, { errorMessage: linkImageErrorMessage })
}

function linksAdministratedImage({ session, linkedImageCollection }: { session: SessionMaybeUser } & LinkedImageRuleData) {
    return !linkedImageCollection || administratesCollection(linkedImageCollection).auth(session).authorized
}

/** The implementer's rule as one check, so its message is its own whichever of its branches fails. */
function asOneCheck(implementerRule: Authorizer) {
    return ({ session }: { session: SessionMaybeUser }): { success: true } | { success: false, errorMessage?: string } => {
        const result = implementerRule.auth(session)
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

/** An owner's rule, which may still need data of its own. */
export type OwnerRule<OwnerData extends object> = RequireBuilder<OwnerData, never, UserGuaranteeOption, UserGuaranteeOption>
