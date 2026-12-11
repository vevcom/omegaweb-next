import { mailAddressDataFieldSchemas, mailAddressParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const writtenAddress = mailAddressDataFieldSchemas.pick({ localPart: true, domain: true })
const mailAddressId = mailAddressParamsFieldSchemas.pick({ mailAddressId: true })

/**
 * The address an owner's row has on our mail domains. An owner implements it whole in its own
 * contract, with its rule for each entry and the implementation params that name its row, which
 * are also what `read` takes.
 */
export const mailAddressContract = defineSubContract('mailAddress', {
    read: {},
    update: {
        params: mailAddressId,
        data: writtenAddress,
    },
    updateForwarding: {
        params: mailAddressId,
        data: mailAddressDataFieldSchemas.pick({ forwardsToPrivateEmail: true }),
    },
})
