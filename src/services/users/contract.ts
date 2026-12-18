import { userAuth, userIdOrUsersAdmin } from './auth'
import { userDataFieldSchemas, userParamsFieldSchemas, userPasswordSchema, userSchemas } from './schemas'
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
    updatePassword: {
        params: userParamsFieldSchemas.pick({ id: true }),
        data: userPasswordSchema,
        authorizer: userIdOrUsersAdmin,
    },
    registerNewEmail: {
        params: userParamsFieldSchemas.pick({ id: true, site: true }),
        data: userDataFieldSchemas.pick({ email: true, currentPassword: true }),
        authorizer: userIdOrUsersAdmin,
    },
    search: categorySearchContract.search.implement({ authorizer: Require.permission('USERS_USE') }),
    connectStudentCard: {
        params: userParamsFieldSchemas.pick({ id: true }),
        data: userDataFieldSchemas.pick({ studentCard: true }),
        // A card is connected by the user it belongs to, who scanned it themselves.
        authorizer: Require.userId(),
    },
    disconnectStudentCard: {
        params: userParamsFieldSchemas.pick({ id: true }),
        // A user admin can remove a card for someone else, for example one that was lost.
        authorizer: userIdOrUsersAdmin,
    },
    destroy: {
        params: userParamsFieldSchemas.pick({ id: true }),
        authorizer: Require.permission('USERS_ADMIN'),
    },
    // A user may leave on their own. Only an admin may let them back in.
    archive: {
        params: userParamsFieldSchemas.pick({ id: true }),
        authorizer: userIdOrUsersAdmin,
    },
    unarchive: {
        params: userParamsFieldSchemas.pick({ id: true }),
        authorizer: Require.permission('USERS_ADMIN'),
    },
})
