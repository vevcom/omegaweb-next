'use server'
import { statusOidcRoleOperations } from '@/services/status/oidcRoles/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const connectGroupToReadDetailsRoleAction = makeAction(statusOidcRoleOperations.readDetails.groups.connectGroup)

export const disconnectGroupFromReadDetailsRoleAction =
    makeAction(statusOidcRoleOperations.readDetails.groups.disconnectGroup)

export const connectGroupToWriteNoticesRoleAction = makeAction(statusOidcRoleOperations.writeNotices.groups.connectGroup)

export const disconnectGroupFromWriteNoticesRoleAction =
    makeAction(statusOidcRoleOperations.writeNotices.groups.disconnectGroup)
