import { mailAddressExternalDataFieldSchemas, mailAddressExternalParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { marksOwnedBySelf } from '@/services/mail/auth'
import { mailTraversalContract } from '@/services/mail/traversal/contract'
import { defineContract } from '@/services/serviceContract'

/**
 * External addresses have no owners: they are the pool any list owner may pick from, so the owners
 * of any list read them, given every list's owner matrix, as do the mail server permissions. Only
 * MAILSERVER_ADMIN changes the addresses.
 */
const readsExternalAddresses = Require.permission('MAILSERVER_USE')
    .or()
    .permission('MAILSERVER_ADMIN')
    .or()
    .permission('MAIL_ALIAS_CREATE')
    .or()
    .permission('MAIL_LIST_CREATE')
    .or()
    .anyVisibility({
        key: 'mailingListOwnerVisibilities',
        errorMessage: 'Bare eierne av en e-postliste ser de eksterne adressene',
    })
const readsTraversal = Require.allOf(readsExternalAddresses, marksOwnedBySelf)
const changesExternalAddresses = Require.permission('MAILSERVER_ADMIN')

const writtenAddress = mailAddressExternalDataFieldSchemas.pick({ address: true, description: true })
const mailAddressExternal = mailAddressExternalParamsFieldSchemas.pick({ id: true })

export const mailAddressExternalContract = defineContract('mailExternalAddresses', {
    create: {
        data: writtenAddress,
        authorizer: changesExternalAddresses,
    },
    readMany: {
        authorizer: readsExternalAddresses,
    },
    readTraversal: mailTraversalContract.read.implement({
        authorizer: readsTraversal,
    }),
    update: {
        params: mailAddressExternal,
        data: writtenAddress,
        authorizer: changesExternalAddresses,
    },
    destroy: {
        params: mailAddressExternal,
        authorizer: changesExternalAddresses,
    },
})
