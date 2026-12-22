'use client'
import useAllowed from '@/hooks/capabilities/useAllowed'
import { paymentClientCapabilities } from '@/capabilities/ledger/payments/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { PaymentProvider } from '@/prisma-generated-pn-types'

export type PaymentMethods = ReturnType<typeof usePaymentMethods>

/** Which of the available ways to pay the user is offered, and whether that leaves a choice. */
export default function usePaymentMethods(availablePaymentMethods: PaymentProvider[]) {
    const allowed = useAllowed({ payManually: ClientCapabilities.under(paymentClientCapabilities, 'createManual') })
    // A manual payment offered beside another way to pay bypasses it, so only one who may pay manually is offered it.
    const paymentMethods = availablePaymentMethods.length > 1
        ? availablePaymentMethods.filter(method => method !== 'MANUAL' || allowed.payManually.authorized)
        : availablePaymentMethods

    return { paymentMethods, chooses: paymentMethods.length > 1, allowed }
}
