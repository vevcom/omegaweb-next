import '@ow-server-only'
import { and } from '@prisma/orm-postgres/orm-client'
import type { FieldsOf } from '@/prisma/types'

/** Whether a transaction paid for something and still does, for Prisma 8 as `validTransactionFilter` is for Prisma 7. */
export const validTransaction = ({ state, refundOf }: FieldsOf<'LedgerTransaction'>) =>
    and(state.eq('SUCCEEDED'), refundOf.none())
