import type { companyUserFields, companyUserOfSessionFields } from './constants'
import type { Company, CompanyUser, CompanyUserCredentials } from '@/prisma-generated-pn-types'

export type CompanyUserFiltered = Pick<CompanyUser, typeof companyUserFields[number]>

export type CompanyUserWithCompany = CompanyUserFiltered & {
    company: Pick<Company, 'id' | 'name'>,
    /** Only whether there is a password, never the hash. */
    credentials: Pick<CompanyUserCredentials, 'credentialsUpdatedAt'> | null,
}

/**
 * What a session carries of the company user it belongs to. The company and whether the user is
 * its admin are here, as a user's memberships are on theirs, so an authorizer checks them without
 * asking the database.
 */
export type CompanyUserOfSession = Pick<CompanyUser, typeof companyUserOfSessionFields[number]> & {
    company: Pick<Company, 'id' | 'name'>,
}
