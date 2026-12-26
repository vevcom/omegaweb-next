import { mailAddressDataFieldSchemas, mailAddressParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const writtenAddress = mailAddressDataFieldSchemas.pick({ localPart: true, domain: true })
const mailAddressId = mailAddressParamsFieldSchemas.pick({ mailAddressId: true })

/**
 * The address an owner's row has on our mail domains. An owner implements it whole in its own
 * contract, with its authorizer for each entry and the implementation params that name its row, which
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

/**
 * The sub-service's own, which `implementMailAddressOperations` hands every owner under `internal`,
 * for its operations to call in the transaction that writes or deletes its row.
 */
export const mailAddressInternalContract = defineSubContract('mailAddressInternal', {
    create: { data: writtenAddress },
    destroy: { params: mailAddressId },
})
