import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { defineContract } from '@/services/serviceContract'

export const interestGroupContract = defineContract('interestGroups', {
    cmsParagraphs: cmsParagraphContract.implement({
        authorizers: {
            read: Require.permission('INTEREST_GROUP_USE'),
            updateContent: Require.permission('INTEREST_GROUP_ADMIN'),
        },
    }),
})
