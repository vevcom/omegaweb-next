import { readDetailsRole, writeNoticesRole } from './constants'
import { specialOidcRoleEntries } from '@/services/auth/oidc/roles/subservice/contract'
import { defineContract } from '@/services/serviceContract'

/** The roles that say what a user may do on the status page, which signs its users in here. */
export const statusOidcRoleContract = defineContract('statusOidcRoles', {
    readDetails: specialOidcRoleEntries(readDetailsRole),
    writeNotices: specialOidcRoleEntries(writeNoticesRole),
})
