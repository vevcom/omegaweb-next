import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { defineContract } from '@/services/serviceContract'

export const cabinBookingContract = defineContract('cabinBooking', {
    cmsParagraphs: cmsParagraphContract.implement({
        authorizers: {
            read: Require.permission('CABIN_USE'),
            updateContent: Require.permission('CABIN_ADMIN'),
        },
    }),
})
