import { cabinBookingDataFieldSchemas, cabinBookingParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { ledgerAccountAccess } from '@/services/ledger/accounts/ownership'
import { defineContract } from '@/services/serviceContract'

export const cabinBookingContract = defineContract('cabinBooking', {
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
