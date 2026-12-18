import { Require } from '@/auth/authorizer/Require'

/**
 * A shop's regular level decides who may see it and buy in it, its admin level who may change its
 * products, its visibility and the account it pays into. SHOP_ADMIN bypasses both levels for
 * every shop, and is the only way to create one. Both levels still need
 * `{ visibility: DoubleLevelVisibilityMatrix }` supplied via `.data()`.
 *
 * Kept here, since the levels are shared: the admin level by the product service, since a product
 * sold in one shop alone is that shop's to describe, and the regular level by the purchases.
 */
export const shopRegularLevel = Require.permission('SHOP_ADMIN').or().levelOfDoubleVisibility({ level: 'REGULAR' })
export const shopAdminLevel = Require.permission('SHOP_ADMIN').or().levelOfDoubleVisibility({ level: 'ADMIN' })
