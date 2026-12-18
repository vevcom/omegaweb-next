import { userAuth, userIdOrUsersAdmin } from './auth'
import { userParamsFieldSchemas, userSchemas } from './schemas'
import { mailAddressContract } from '@/services/mail/address/contract'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { categorySearchContract } from '@/services/search/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const userContract = defineContract('users', {
    vevenMailAddress: mailAddressContract.implement({
        implementationParams: userSchemas.params.vevenMailAddress,
        authorizers: {
            read: userAuth.readVevenMailAddress,
            update: userAuth.updateVevenMailAddress,
            updateForwarding: userAuth.updateVevenMailAddressForwarding,
        },
    }),
    updateBioParagraphContent: cmsParagraphContract.updateContent.implement({
        implementationParams: userParamsFieldSchemas.pick({ userId: true }),
        authorizer: userIdOrUsersAdmin,
    }),
    search: categorySearchContract.search.implement({ authorizer: Require.permission('USERS_USE') }),
})
