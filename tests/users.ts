import { prisma } from '@/prisma-pn-client-instance'
import { userPrivateSelection } from '@/services/users/constants'
import { userOperations } from '@/services/users/operations'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { Data } from '@/services/serviceOperation'

/** A user made the way an administrator makes one, with a verified email and not registered yet. */
export async function createTestUser(
    username: string,
    changes: Partial<Omit<Data<typeof userOperations.create>, 'username'>> = {},
) {
    return await userOperations.create.internalCall({
        data: {
            username,
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            emailVerified: new Date().toISOString(),
            ...changes,
        },
    })
}

/** The row of a user alone, with no name, no membership and no mail address row, and an email not verified. */
export async function insertTestUser(username: string, changes: Partial<Omit<Prisma.UserCreateInput, 'username'>> = {}) {
    return await prisma.user.create({
        data: {
            username,
            email: `${username}@omega.ntnu.no`,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            ...changes,
        },
        select: userPrivateSelection,
    })
}
