import { paymentParamsFieldSchemas } from '@/services/ledger/payments/schemas'
import { defineSubContract } from '@/services/serviceContract'

/**
 * The payment record, which a collected payment and a manual one both are. The payments implement
 * it once for each, and the implementation decides which it makes.
 */
export const paymentCreationContract = defineSubContract('paymentCreation', {
    create: {
        params: paymentParamsFieldSchemas.pick({
            funds: true,
            descriptionLong: true,
            descriptionShort: true,
            manualFees: true,
            bankAccountNumber: true,
        }),
    },
})
