'use client'
import useAuthorizer from '@/hooks/capabilities/useAuthorizer'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import type { PaymentProvider } from '@/prisma-generated-pn-types'

export type PaymentMethods = ReturnType<typeof usePaymentMethods>

/** Which of the available ways to pay the user is offered, and whether that leaves a choice. */
export default function usePaymentMethods(availablePaymentMethods: PaymentProvider[]) {
    const canPayManually = useAuthorizer({ capability: paymentCapabilities.createManual }).authorized
    // A manual payment offered beside another way to pay bypasses it, so only one who may pay manually is offered it.
    const paymentMethods = availablePaymentMethods.length > 1
        ? availablePaymentMethods.filter(method => method !== 'MANUAL' || canPayManually)
        : availablePaymentMethods

    return { paymentMethods, chooses: paymentMethods.length > 1, canPayManually }
}
