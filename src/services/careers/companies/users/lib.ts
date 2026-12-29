import type { CompanyUser } from '@/prisma-generated-pn-types'

export const companyUserLib = {
    fullName,
} as const

/** The name of a user of a company, as the site writes it. */
function fullName({ firstname, lastname }: Pick<CompanyUser, 'firstname' | 'lastname'>) {
    return `${firstname} ${lastname}`
}
