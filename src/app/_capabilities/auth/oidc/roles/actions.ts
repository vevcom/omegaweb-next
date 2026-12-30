'use server'
import { oidcRoleOperations } from '@/services/auth/oidc/roles/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createOidcRoleAction = makeAction(oidcRoleOperations.create)

export const updateOidcRoleAction = makeAction(oidcRoleOperations.update)

export const destroyOidcRoleAction = makeAction(oidcRoleOperations.destroy)

export const connectGroupToOidcRoleAction = makeAction(oidcRoleOperations.groups.connectGroup)

export const disconnectGroupFromOidcRoleAction = makeAction(oidcRoleOperations.groups.disconnectGroup)
