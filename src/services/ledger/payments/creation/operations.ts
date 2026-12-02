import '@ow-server-only'
import { paymentCreationContract } from './contract'
import { paymentIncluder } from '@/services/ledger/payments/constants'
import { defineSubOperation } from '@/services/serviceOperation'
import type { PaymentProvider } from '@/prisma-generated-pn-types'

/**
 * The payment record as its provider makes it. Manual payments are special in that they succeed at
 * once and their fees are given by the caller.
 */
export function paymentCreation(provider: PaymentProvider) {
    return defineSubOperation(paymentCreationContract.create, {
        operation: async ({ prisma, params }) => prisma.payment.create({
            data: {
                provider,
                funds: params.funds,

                ...(provider === 'STRIPE' && {
                    state: 'PENDING',
                    stripePayment: {
                        create: {},
                    }
                }),

                ...(provider === 'MANUAL' && {
                    state: 'SUCCEEDED',
                    fees: params.manualFees,
                    manualPayment: {
                        create: {
                            bankAccountNumber: params.bankAccountNumber,
                        },
                    },
                })
            },
            include: paymentIncluder,
        }),
    })
}
