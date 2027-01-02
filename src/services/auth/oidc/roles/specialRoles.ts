import '@ow-server-only'
import { statusOidcRoleOperations } from '@/services/status/oidcRoles/operations'
import type { SpecialOidcRole } from '@/prisma-generated-pn-types'

/** Every role the code declares, by its name. */
export const specialOidcRoles = {
    STATUS_READ_DETAILS: statusOidcRoleOperations.readDetails,
    STATUS_WRITE_NOTICES: statusOidcRoleOperations.writeNotices,
} as const satisfies { [Special in SpecialOidcRole]: { special: Special } }
