import type { CompanyUser, Prisma } from '@/prisma-generated-pn-types'

export const companyUserLib = {
    fullName,
    everyWordInNameOrEmail,
} as const

/** The name of a user of a company, as the site writes it. */
function fullName({ firstname, lastname }: Pick<CompanyUser, 'firstname' | 'lastname'>) {
    return `${firstname} ${lastname}`
}

function everyWordInNameOrEmail(query: string): Prisma.CompanyUserWhereInput[] {
    return query.split(/\s+/).map(word => {
        const contains = { contains: withoutWildcards(word), mode: 'insensitive' } as const
        return { OR: [{ firstname: contains }, { lastname: contains }, { email: contains }] }
    })
}

/** `contains` becomes an ILIKE, in which `%`, `_` and the backslash mean something unless escaped. */
function withoutWildcards(word: string) {
    return word.replace(/[\\%_]/g, '\\$&')
}
