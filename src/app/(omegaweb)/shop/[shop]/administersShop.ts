import { runCapabilities } from '@/auth/authorizer/capabilities'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'

/**
 * Whether the viewer administers the shop in any way: passing the authorizer of any one of its
 * administering operations is enough. The shop page uses it to decide whether to load what the
 * admin controls need (the products to connect, the accounts); which controls to show is then
 * each operation's own authorizer. Not SHOP_ADMIN alone, since a group handed a shop's admin level
 * administers it from here.
 */
export function administersShop(session: SessionMaybeUser, visibility: DoubleLevelVisibilityMatrix) {
    const authorizerData = { visibility }
    return Object.values(runCapabilities(session, {
        createProduct: { capability: shopCapabilities.createProduct, authorizerData },
        connectProduct: { capability: shopCapabilities.connectProduct, authorizerData },
        updateProduct: { capability: shopCapabilities.updateProduct, authorizerData },
        update: { capability: shopCapabilities.update, authorizerData },
        updateRegularLevel: { capability: shopCapabilities.visibility.updateRegularLevel, authorizerData },
        updateAdminLevel: { capability: shopCapabilities.visibility.updateAdminLevel, authorizerData },
    })).some(capability => capability.authorized)
}
