import '@ow-server-only'
import { runCapability } from '@/auth/authorizer/capabilities'
import { statusOidcRoleCapabilities } from '@/capabilities/status/oidcRoles/capabilities'
import { statusOidcRoleClientCapabilities } from '@/capabilities/status/oidcRoles/clientCapabilities'
import { statusOidcRoleServerCapabilities } from '@/capabilities/status/oidcRoles/serverCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { OidcRoleGroupsCapabilities } from '@/components/OidcRoles/OidcRoleGroups'
import type { SpecialOidcRole } from '@/prisma-generated-pn-types'
import type { oidcRoleOperations } from '@/services/auth/oidc/roles/operations'

const readDetails = ClientCapabilities.under(statusOidcRoleClientCapabilities, 'readDetails')
const writeNotices = ClientCapabilities.under(statusOidcRoleClientCapabilities, 'writeNotices')

/** What each special role is read and administered with, which its owner gives. */
export const specialOidcRoleAdministration: Record<SpecialOidcRole, SpecialOidcRoleAdministration> = {
    STATUS_READ_DETAILS: {
        isFor: session => runCapability(session, { capability: statusOidcRoleCapabilities.readDetails.read }).authorized,
        read: () => statusOidcRoleServerCapabilities.readDetails.read({}),
        readGroups: () => statusOidcRoleServerCapabilities.readDetails.groups.readGroups({}),
        groups: ClientCapabilities.under(readDetails, 'groups'),
    },
    STATUS_WRITE_NOTICES: {
        isFor: session => runCapability(session, { capability: statusOidcRoleCapabilities.writeNotices.read }).authorized,
        read: () => statusOidcRoleServerCapabilities.writeNotices.read({}),
        readGroups: () => statusOidcRoleServerCapabilities.writeNotices.groups.readGroups({}),
        groups: ClientCapabilities.under(writeNotices, 'groups'),
    },
}

type SpecialOidcRoleAdministration = {
    isFor: (session: SessionMaybeUser) => boolean,
    read: () => Promise<Awaited<ReturnType<typeof oidcRoleOperations.readSpecial>>[number]>,
    readGroups: () => ReturnType<typeof oidcRoleOperations.groups.readGroups>,
    groups: OidcRoleGroupsCapabilities,
}
