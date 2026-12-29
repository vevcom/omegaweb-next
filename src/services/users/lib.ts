import type { User } from '@/prisma-generated-pn-types'

export const userLib = {
    fullName,
} as const

/** The name of a user, as the site writes it. */
function fullName({ firstname, lastname }: Pick<User, 'firstname' | 'lastname'>) {
    return `${firstname} ${lastname}`
}
