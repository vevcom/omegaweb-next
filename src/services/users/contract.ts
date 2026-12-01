import { userAuth } from './auth'
import { userSchemas } from './schemas'
import { mailAddressContract } from '@/services/mail/address/contract'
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
})
