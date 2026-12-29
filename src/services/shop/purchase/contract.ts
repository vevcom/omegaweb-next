import { purchaseDataFieldSchemas, purchaseResultSchema } from './schemas'
import { texts } from '@/services/shop/texts'
import { Require } from '@/auth/authorizer/Require'
import { checkDoubleLevelVisibility } from '@/auth/visibility/checkVisibility'
import { shopRegularLevel } from '@/services/shop/shop/auth'
import { purchaseCreationContract } from '@/services/shop/purchase/creation/contract'
import { defineContract } from '@/services/serviceContract'
import type { MembershipFiltered } from '@/services/groups/types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'

/** The kiosk: a session allowed to charge other users for what they buy. */
const chargesOthers = Require.permission('PURCHASE_ADMIN')

export const purchaseContract = defineContract('shopPurchases', {
    // Buying for yourself, in a shop you can see. Needs `{ userId, visibility }`.
    create: purchaseCreationContract.create.implement({
        authorizer: Require.allOf(Require.userId(), shopRegularLevel),
        retryGuard: true,
        result: purchaseResultSchema,
    }),

    // The kiosk charges the owner of the card, so it is the owner, not the kiosk, who must be
    // allowed to buy in the shop: their memberships are held to the shop's regular level. Needs
    // `{ membershipsOfUser, visibility }`.
    createOnBehalf: purchaseCreationContract.create.implement({
        authorizer: chargesOthers.custom<{
            membershipsOfUser: MembershipFiltered[],
            visibility: DoubleLevelVisibilityMatrix,
        }>(
            ({ membershipsOfUser, visibility }) => checkDoubleLevelVisibility(membershipsOfUser, visibility, 'REGULAR'),
            { errorMessage: texts.cardOwnerMayNotBuy }
        ),
    }),

    // The permission alone: the card is resolved to its owner only after this has passed, so the
    // endpoint answers the same for known and unknown cards to anyone else. Whether the owner may
    // shop there is then for the authorizer of `createOnBehalf`.
    createByStudentCard: {
        data: purchaseDataFieldSchemas.pick({
            shopId: true,
            products: true,
            studentCard: true,
        }),
        authorizer: chargesOthers,
        retryGuard: true,
        result: purchaseResultSchema,
    },
})
