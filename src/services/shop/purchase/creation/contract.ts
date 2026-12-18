import { purchaseDataFieldSchemas, purchaseParamsFieldSchemas } from '@/services/shop/purchase/schemas'
import { defineSubContract } from '@/services/serviceContract'

/**
 * The one way a purchase is made: the buyer is a user id, however the caller got hold of it.
 * Implemented as `create` (the session user buying for themselves) and `createOnBehalf` (the
 * kiosk charging the owner of a student card).
 */
export const purchaseCreationContract = defineSubContract('purchaseCreation', {
    create: {
        params: purchaseParamsFieldSchemas.pick({
            userId: true,
        }),
        /** What is bought, and where. */
        data: purchaseDataFieldSchemas.pick({
            shopId: true,
            products: true,
        }),
    },
})
