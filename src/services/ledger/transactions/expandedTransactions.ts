import '@ow-server-only'
import { linked } from '@/prisma/linked'
import { preparedOn, prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { RowOf } from '@/prisma/types'

const { EventVariant, LedgerTransaction } = prisma8Of(root).orm.public

// The variant, and through it the event, a registration's payment is for.
const variantOfPayment = EventVariant.fragment(variants => variants
    .select('name')
    .include('event', event => event.select('name', 'location', 'eventStart', 'eventEnd')))

/** Includes what {@link expanded} takes. */
export const withExpansion = LedgerTransaction.fragment(transactions => transactions
    .include('ledgerEntries')
    .include('payment', payment => payment
        // Never clientSecret/paymentIntentId: both sides can read this. The payer gets
        // the clientSecret from ExpandedPayment instead.
        .include('stripePayment', stripePayment => stripePayment.select('createdAt', 'updatedAt'))
        .include('manualPayment'))
    // Never secret, notes, tenantNotes, userId or guestUserId: both sides can read this.
    .include('booking', booking => booking
        .select('start', 'end', 'numberOfMembers', 'numberOfNonMembers', 'totalPrice')
        .include('event', event => event.select('name')))
    // A paid registration holds a place, shown through its quota, or sits on the waiting list of its
    // variant should it have lost the place after paying.
    .include('eventRegistration', registration => registration
        .include('quota', quota => quota
            .select('name')
            .include('variant', variant => variant.with(variantOfPayment)))
        .include('waitingListVariant', variant => variant.with(variantOfPayment)))
    .include('purchase', purchase => purchase
        .include('shop', shop => shop.select('name'))
        .include('PurchaseProduct', products => products
            .include('product', product => product.select('name')))))

// Prepared once, since Prisma 8 takes longer to build this statement than Postgres takes to answer it.
const transactionById = prisma8Of(root).prepare({ id: 'pg/int4@1' }, ({ id }) => (
    LedgerTransaction.with(withExpansion).prepared.firstOrThrow(transaction => transaction.id.eq(id))
))

export async function readExpandedTransaction(prisma: Prisma.TransactionClient, id: number) {
    return expanded(await (await transactionById).query(preparedOn(prisma), { id }))
}

type Row = RowOf<typeof withExpansion>

export function expanded(row: Row) {
    const { booking, ...transaction } = linked('LedgerTransaction', row)
    return {
        ...transaction,
        // Prisma 8 reads a day as text.
        booking: booking && { ...booking, start: new Date(booking.start), end: new Date(booking.end) },
    }
}
