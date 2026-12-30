import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { userPartitions } from '@/services/users/constants'
import { or } from '@prisma/orm-postgres/orm-client'
import type { PrismaClient } from '@/prisma-generated-pn-client'

/**
 * Whether a login reaches an archived user. A password login is matched by user id, and a Feide
 * login by its linked Feide account or by email. The adapter treats archived users as missing, so
 * without this check next auth would try to create a user with their email and fail on the unique
 * constraint.
 */
export async function loginReachesArchivedUser(prisma: PrismaClient, {
    userId,
    feideAccountId,
    email,
}: {
    userId?: number,
    feideAccountId?: string,
    email?: string | null,
}) {
    const archivedUser = await prisma8Of(prisma).orm.public.User
        .where(userPartitions.archived)
        .where(user => or(
            ...(userId !== undefined ? [user.id.eq(userId)] : []),
            ...(feideAccountId ? [user.feideAccount.some({ id: feideAccountId })] : []),
            ...(email ? [user.email.eq(email), user.feideAccount.some({ email })] : []),
        ))
        .select('id')
        .first()
    return archivedUser !== null
}
