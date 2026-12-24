'use server'
import { aliasMailAddressOperations, aliasOperations } from '@/services/mail/alias/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createMailAliasAction = makeAction(aliasOperations.create)
export const updateMailAliasDescriptionAction = makeAction(aliasOperations.updateDescription)
export const updateMailAliasVisibilityAction = makeAction(aliasOperations.visibility.update)
export const destroyMailAliasAction = makeAction(aliasOperations.destroy)
export const updateMailAliasAddressAction = makeAction(aliasMailAddressOperations.update)
export const updateMailAliasAddressForwardingAction = makeAction(aliasMailAddressOperations.updateForwarding)
