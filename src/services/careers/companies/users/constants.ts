import type { CompanyUser } from '@/prisma-generated-pn-types'

/** What is read of a company user: everything but what only signing in needs. */
export const companyUserFields = [
    'id',
    'companyId',
    'email',
    'firstname',
    'lastname',
    'admin',
    'active',
    'emailVerified',
    'createdAt',
    'updatedAt',
] as const satisfies (keyof CompanyUser)[]

/** What a session carries of the company user it belongs to, beside their company. */
export const companyUserOfSessionFields = [
    'id',
    'email',
    'firstname',
    'lastname',
    'admin',
] as const satisfies (keyof CompanyUser)[]
