'use server'
import { oidcServiceOperations } from '@/services/auth/oidc/services/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createOidcServiceAction = makeAction(oidcServiceOperations.create)

export const updateOidcServiceAction = makeAction(oidcServiceOperations.update)

export const setRolesOfOidcServiceAction = makeAction(oidcServiceOperations.setRoles)

export const renewOidcServiceSecretAction = makeAction(oidcServiceOperations.renewSecret)

export const destroyOidcServiceAction = makeAction(oidcServiceOperations.destroy)
