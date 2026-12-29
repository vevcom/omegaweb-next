import type { Booking } from '@/prisma-generated-pn-types'

/** What an administrator is told of a booking: whether it stands, and whether it is paid for. */
export function bookingStatus({ canceled, transactionTimeout, ledgerTransactions }: BookingWithPayments): string {
    if (canceled) return 'Kansellert'
    if (ledgerTransactions.length > 0) return 'Betalt'
    // Such as a booking that keeps the cabin free for an event.
    if (!transactionTimeout) return 'Ingen betaling registrert'
    return transactionTimeout > new Date() ? 'Venter på betaling' : 'Utløpt'
}

type BookingWithPayments = Pick<Booking, 'canceled' | 'transactionTimeout'> & {
    /** Those that paid for it and are not refunded. */
    ledgerTransactions: { id: number }[],
}
