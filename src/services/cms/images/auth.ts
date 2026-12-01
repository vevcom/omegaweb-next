import { dynamicImageAuth } from '@/services/images/dynamic/auth'
import { specialImagePanelAuth } from '@/services/images/specialPanels/auth'
import { Require } from '@/auth/authorizer/Require'
import type { Authorizer, UserRequiredOutOpt } from '@/auth/authorizer/Authorizer'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { SpecialCollection } from '@/prisma-generated-pn-types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'

type CollectionOfImage = { special: SpecialCollection | null, visibility: DoubleLevelVisibilityMatrix }

/** The data of a rule of the cms image update: the collection of the image it links in, null when it links none. */
export type LinkedImageRuleData = { linkedImageCollection: CollectionOfImage | null }

const linkImageErrorMessage = 'Du kan bare bruke bilder fra samlinger du administrerer'

export const cmsImageAuth = {
    /**
     * The rule of every implementer of the cms image update: its own rule for the cms image, and for
     * an image linked into it, administrating the collection the image is in, which the implementer's
     * rule does not cover. `linkedImageCollection` is null when no image is linked.
     */
    update: (implementerRule: Authorizer, linkedImageCollection: CollectionOfImage | null): Authorizer => (
        updateRule(implementerRule).data({ linkedImageCollection })
    ),

    /**
     * The same rule as one const, for an owner whose update is an entry of its contract and so runs
     * no rule but the entry's. The linked image's collection is its data.
     */
    updateRule,
} as const

function updateRule(ownerRule: Authorizer) {
    return Require
        .custom(asOneCheck(ownerRule))
        .custom<LinkedImageRuleData>(({ session, linkedImageCollection }) => (
            !linkedImageCollection || administratesCollection(linkedImageCollection).auth(session).authorized
        ), { errorMessage: linkImageErrorMessage })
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
        : dynamicImageAuth.updateCollection.data({ visibility: collection.visibility })
}
