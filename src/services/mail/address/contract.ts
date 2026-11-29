import { mailAddressSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

/**
 * The address an owner's row has on our mail domains. An owner implements it whole in its own
 * contract, with its rule for each entry and the implementation params that name its row, which
 * are also what `read` takes.
 */
export const mailAddressContract = defineSubContract('mailAddress', {
    read: {},
    update: {
        params: mailAddressSchemas.params.update,
        data: mailAddressSchemas.data.update,
    },
    updateForwarding: {
        params: mailAddressSchemas.params.updateForwarding,
        data: mailAddressSchemas.data.updateForwarding,
    },
})
