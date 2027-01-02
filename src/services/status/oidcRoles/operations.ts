import '@ow-server-only'
import { readDetailsRole, writeNoticesRole } from './constants'
import { statusOidcRoleContract } from './contract'
import { implementSpecialOidcRole } from '@/services/auth/oidc/roles/subservice/implementSpecial'

export const statusOidcRoleOperations = {
    readDetails: implementSpecialOidcRole(statusOidcRoleContract.readDetails, readDetailsRole),
    writeNotices: implementSpecialOidcRole(statusOidcRoleContract.writeNotices, writeNoticesRole),
} as const
