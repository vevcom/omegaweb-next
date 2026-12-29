import { userOperations } from '@/services/users/operations'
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
