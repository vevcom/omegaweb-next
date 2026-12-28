import { cabinBookingParamsFieldSchemas } from '@/services/cabin/booking/schemas'
import { LedgerTransactionPurpose } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const ledgerTransactionParamsFieldSchemas = z.object({
    id: z.number(),
    createdAt: z.date(),
    accountId: z.number(),
    purpose: z.nativeEnum(LedgerTransactionPurpose),
    ledgerEntries: z.object({
        funds: z.number(),
        fees: z.number().optional(),
        ledgerAccountId: z.number(),
    }).array(),
    paymentId: z.number().optional(),
    description: z.string().optional(),
    // Traceability back to what the transaction paid for. At most one is ever set,
    // depending on `purpose`.
    eventRegistrationId: z.number().optional(),
    bookingId: z.number().optional(),
    purchaseId: z.number().optional(),
    paidById: z.number().optional(),
    bookingSecret: cabinBookingParamsFieldSchemas.shape.secret.optional(),
})
