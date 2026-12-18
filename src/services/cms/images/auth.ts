import { dynamicImageAuth } from '@/services/images/dynamic/auth'
import { specialImagePanelAuth } from '@/services/images/specialPanels/auth'
import { Require } from '@/auth/authorizer/Require'
import type { Authorizer, UserRequiredOutOpt } from '@/auth/authorizer/Authorizer'
import type { SpecialCollection } from '@/prisma-generated-pn-types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'

type CollectionOfImage = { special: SpecialCollection | null, visibility: DoubleLevelVisibilityMatrix }

export const cmsImageAuth = {
    /**
     * The rule of every implementer of the cms image update: its own rule for the cms image, and for
     * an image linked into it, administrating the collection the image is in, which the implementer's
     * rule does not cover. `linkedImageCollection` is null when no image is linked.
     */
    update: (implementerRule: Authorizer, linkedImageCollection: CollectionOfImage | null): Authorizer => (
        linkedImageCollection
            ? Require.allOf(
                Require.custom(({ session }) => {
                    const result = implementerRule.auth(session)
                    return result.authorized ? { success: true } : { success: false, errorMessage: result.getErrorMessage }
                }),
                linkImage(linkedImageCollection),
            )
            : implementerRule
    ),
} as const

/**
 * A dynamic collection is administrated by its admin level, or IMAGE_ADMIN as everywhere, and a
 * special one by whoever passes the panel auth of the service owning it.
 */
function linkImage(collection: CollectionOfImage) {
    const administratesCollection: Authorizer<UserRequiredOutOpt, object | undefined> = collection.special
        ? specialImagePanelAuth[collection.special]
        : dynamicImageAuth.updateCollection.data({ visibility: collection.visibility })
    return Require.custom(({ session }) => administratesCollection.auth(session).authorized, {
        errorMessage: 'Du kan bare bruke bilder fra samlinger du administrerer',
    })
}
