import '@ow-server-only'
import { feideRealmsLinkableByEmail } from '@/lib/feide/constants'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { userPartitions } from '@/services/users/constants'
import { or } from '@prisma/orm-postgres/orm-client'
import type { PrismaClient } from '@/prisma-generated-pn-client'
import type { Awaitable } from '@/lib/awaitable'

/**
 * Next auth links a Feide login that has no Feide account yet to the user the adapter finds by
 * email. That is only allowed when the Feide user studies at a trusted institution and the user has
 * neither a password nor another Feide account. Otherwise the email alone would hand over the user.
 * The email may reach two users, one by their own and one by their Feide account's, and then neither is linked.
 *
 * `readRealms` reads the institutions of the Feide user's study programmes. It costs a call to Feide,
 * so it is only made when there is a user to link to.
 */
export async function feideLoginMayLinkByEmail(prisma: PrismaClient, {
    providerAccountId,
    email,
    readRealms,
}: {
    providerAccountId: string,
    email: string | undefined | null,
    readRealms: () => Awaitable<string[]>,
}) {
    const { FeideAccount, User } = prisma8Of(prisma).orm.public
    const knownAccount = await FeideAccount.whereUnique({ id: providerAccountId }).select('id').first()
    if (knownAccount || !email) return true

    const usersByEmail = await User
        .where(userPartitions.unarchived)
        .where(user => or(user.email.eq(email), user.feideAccount.some({ email })))
        .select('id')
        .include('credentials', credentials => credentials.select('userId'))
        .include('feideAccount', feideAccount => feideAccount.select('id'))
        .all()
    if (usersByEmail.length === 0) return true
    if (usersByEmail.some(user => user.credentials ?? user.feideAccount)) return false

    const realms = await readRealms()
    return realms.some(realm => feideRealmsLinkableByEmail.includes(realm))
}
