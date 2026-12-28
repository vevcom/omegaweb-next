import {
    cabinBookingDataFieldSchemas,
    cabinBookingParamsFieldSchemas,
    datesMessage,
    startsBeforeEndAndNotInThePast,
} from './schemas'
import { requireBookingAccess, requireBookingHolder } from '@/auth/authorizer/RequireBookingAccess'
import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { ledgerAccountAccess } from '@/services/ledger/accounts/ownership'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const bookingUserAttached = cabinBookingDataFieldSchemas.pick({
    start: true,
    end: true,
    tenantNotes: true,
    acceptedTerms: true,
    numberOfMembers: true,
    numberOfNonMembers: true,
}).refine(startsBeforeEndAndNotInThePast, datesMessage)

const bookingNoUser = cabinBookingDataFieldSchemas.pick({
    start: true,
    end: true,
    tenantNotes: true,
    acceptedTerms: true,
    firstname: true,
    lastname: true,
    email: true,
    mobile: true,
}).refine(startsBeforeEndAndNotInThePast, datesMessage)

const bookingUserAttachedParams = cabinBookingParamsFieldSchemas.pick({
    userId: true,
    bookingProducts: true,
})

const bookingNoUserParams = cabinBookingParamsFieldSchemas.pick({
    bookingProducts: true,
})

const bookingAccess = cabinBookingParamsFieldSchemas.pick({
    bookingId: true,
    secret: true,
})

export const cabinBookingContract = defineContract('cabinBooking', {
    createCabinBookingUserAttached: {
        params: bookingUserAttachedParams,
        data: bookingUserAttached,
        authorizer: Require.userId().permission('CABIN_USE'),
    },
    createBedBookingUserAttached: {
        params: bookingUserAttachedParams,
        data: bookingUserAttached,
        authorizer: Require.userId().permission('CABIN_USE'),
    },
    createCabinBookingNoUser: {
        params: bookingNoUserParams,
        data: bookingNoUser,
        authorizer: Require.permission('CABIN_USE'),
    },
    createBedBookingNoUser: {
        params: bookingNoUserParams,
        data: bookingNoUser,
        authorizer: Require.permission('CABIN_USE'),
    },
    readAvailability: {
        authorizer: Require.permission('CABIN_USE'),
    },
    readMany: {
        authorizer: Require.permission('CABIN_ADMIN'),
    },
    read: {
        params: cabinBookingParamsFieldSchemas.pick({
            id: true,
        }),
        authorizer: Require.permission('CABIN_ADMIN'),
    },
    readLedgerAccount: {
        authorizer: Require.permission('CABIN_ADMIN'),
    },
    connectToLedgerAccount: {
        data: cabinBookingDataFieldSchemas.pick({
            ledgerAccountId: true,
        }),
        authorizer: Require.allOf(Require.permission('CABIN_ADMIN'), ledgerAccountAccess('LEDGER_ADMIN')),
    },
    createPayment: {
        params: cabinBookingParamsFieldSchemas.pick({
            bookingId: true,
            secret: true,
            paidById: true,
            amountFromBalance: true,
        }),
        data: cabinBookingDataFieldSchemas.pick({
            provider: true,
            manualFees: true,
            description: true,
        }),
        // Domain access only: may this session pay for *this* booking - owns it (session, or the
        // matching secret for a guest booking with no session to check ownership against) or holds
        // CABIN_ADMIN. Provider/account-ownership authorizer rules are not this operation's business -
        // paymentOperations.create, createManual and ledgerTransactionOperations.create already own those.
        //
        // The one paying, as `callerId`, is the session's user, or none for a visitor. Needs
        // `{ booking, providedSecret, callerId }` supplied via `.data()`.
        authorizer: Require.allOf(requireBookingAccess('CABIN_ADMIN'), Require.callerIdOrNone()),
    },
    releaseReservation: {
        params: bookingAccess,
        // Only the holder of a reservation gives it up. Needs `{ booking, providedSecret }` supplied
        // via `.data()`.
        authorizer: requireBookingHolder(),
    },
    cmsParagraphs: cmsParagraphContract.implement({
        authorizers: {
            read: Require.permission('CABIN_USE'),
            updateContent: Require.permission('CABIN_ADMIN'),
        },
    }),
})

const ofUser = cabinBookingParamsFieldSchemas.pick({ userId: true })

export const cabinBookingInternalContract = defineSubContract('cabinBookingInternal', {
    userHasComingStay: { params: ofUser },
    forgetUser: { params: ofUser },
})
