import { requireBookingAccess, requireBookingHolder } from '@/auth/authorizer/RequireBookingAccess'
import { ledgerAccountAccess } from '@/services/ledger/accounts/ownership'
import { Require } from '@/auth/authorizer/Require'

export const cabinBookingAuth = {
    createCabinBookingUserAttached: Require.userId().permission('CABIN_USE'),

    createCabinBookingNoUser: Require.permission('CABIN_USE'),

    createBedBookingUserAttached: Require.userId().permission('CABIN_USE'),

    createBedBookingNoUser: Require.permission('CABIN_USE'),

    readAvailability: Require.permission('CABIN_USE'),

    readMany: Require.permission('CABIN_ADMIN'),

    read: Require.permission('CABIN_ADMIN'),

    readLedgerAccount: Require.permission('CABIN_ADMIN'),

    connectToLedgerAccount: Require.allOf(Require.permission('CABIN_ADMIN'), ledgerAccountAccess('LEDGER_ADMIN')),

    contract: {
        read: Require.permission('CABIN_USE'),
        updateContent: Require.permission('CABIN_ADMIN'),
    },

    // Domain access only: may this session pay for *this* booking - owns it (session, or the
    // matching secret for a guest booking with no session to check ownership against) or holds
    // CABIN_ADMIN. Provider/account-ownership rules are not this operation's business -
    // paymentOperations.create and ledgerTransactionOperations.create already own those.
    //
    // The one paying, as `callerId`, is the session's user, or none for a visitor. Needs
    // `{ booking, providedSecret, callerId }` supplied via `.data()`.
    createPayment: Require.allOf(requireBookingAccess('CABIN_ADMIN'), Require.callerIdOrNone()),

    // Only the holder of a reservation gives it up. Needs `{ booking, providedSecret }` supplied
    // via `.data()`.
    releaseReservation: requireBookingHolder(),
} as const

