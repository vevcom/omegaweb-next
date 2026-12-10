import {
    cabinBookingDataFieldSchemas,
    cabinBookingParamsFieldSchemas,
    datesMessage,
    startsBeforeEndAndNotInThePast,
} from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { ledgerAccountAccess } from '@/services/ledger/accounts/ownership'
import { defineContract } from '@/services/serviceContract'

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
    cmsParagraphs: cmsParagraphContract.implement({
        authorizers: {
            read: Require.permission('CABIN_USE'),
            updateContent: Require.permission('CABIN_ADMIN'),
        },
    }),
})
