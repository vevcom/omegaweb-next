import type { UserCursor, UserDetails } from './types'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { Prisma, User } from '@/prisma-generated-pn-types'

export const userLib = {
    fullName,
    everyWordInSomeNamePart,
    pageOrder,
} as const

/** The name of a user, as the site writes it. */
function fullName({ firstname, lastname }: Pick<User, 'firstname' | 'lastname'>) {
    return `${firstname} ${lastname}`
}

function everyWordInSomeNamePart(search: string): Prisma.UserWhereInput[] {
    return search.split(/\s+/).filter(Boolean).map(word => ({
        OR: [
            { firstname: { contains: word, mode: 'insensitive' } },
            { lastname: { contains: word, mode: 'insensitive' } },
            { username: { contains: word, mode: 'insensitive' } },
        ],
    }))
}

/** By username alone, which is unique, or by name and then username. */
function pageOrder(
    sort: UserDetails['sort'],
): SortKeys<UserCursor, Prisma.UserWhereInput, Prisma.UserOrderByWithRelationInput> {
    const direction = sort?.direction === 'desc' ? 'desc' : undefined
    const byUsername: ReturnType<typeof pageOrder> = [
        { cursor: 'username', direction, column: <At>(username: At) => ({ username }) },
    ]
    return sort?.field === 'username' ? byUsername : [
        { cursor: 'lastname', direction, column: <At>(lastname: At) => ({ lastname }) },
        { cursor: 'firstname', direction, column: <At>(firstname: At) => ({ firstname }) },
        ...byUsername,
    ]
}
