import type { Prisma } from '@/prisma-generated-pn-types'

/** What is read of a company user: everything but what only signing in needs. */
export const companyUserSelection = {
    id: true,
    companyId: true,
    email: true,
    firstname: true,
    lastname: true,
    admin: true,
    active: true,
    emailVerified: true,
    createdAt: true,
    updatedAt: true,
} as const satisfies Prisma.CompanyUserSelect

export const companyUserWithCompanySelection = {
    ...companyUserSelection,
    company: { select: { id: true, name: true } },
    // Only whether there is a password, never the hash.
    credentials: { select: { credentialsUpdatedAt: true } },
} as const satisfies Prisma.CompanyUserSelect

/** What tells one company user from another across companies, and what the link to their page is made of. */
export const companyUserFoundSelection = {
    id: true,
    firstname: true,
    lastname: true,
    email: true,
    admin: true,
    active: true,
    company: { select: { id: true, name: true } },
} as const satisfies Prisma.CompanyUserSelect

/** A shorter text matches nearly everyone, so the search refuses it. */
export const companyUserSearchMinLength = 2
export const companyUserSearchLimit = 20

/**
 * What a session carries of the company user it belongs to. The company and whether the user is
 * its admin are here, as a user's memberships are on theirs, so an authorizer checks them without
 * asking the database.
 */
export const companyUserOfSessionSelection = {
    id: true,
    email: true,
    firstname: true,
    lastname: true,
    admin: true,
    company: { select: { id: true, name: true } },
} as const satisfies Prisma.CompanyUserSelect

// Admins first, then by name.
export const companyUserOrdering = [
    { admin: 'desc' },
    { firstname: 'asc' },
    { lastname: 'asc' },
    { id: 'asc' },
] as const satisfies Prisma.CompanyUserOrderByWithRelationInput[]

export const companyUserFoundOrdering = [
    { firstname: 'asc' },
    { lastname: 'asc' },
    { id: 'asc' },
] as const satisfies Prisma.CompanyUserOrderByWithRelationInput[]
