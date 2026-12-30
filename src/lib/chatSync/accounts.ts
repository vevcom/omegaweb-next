import '@ow-server-only'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma } from '@/prisma-pn-client-instance'
import type { Homeserver } from './client'
import type { SyncReport } from './report'

const nameOf = (user: { firstname: string, lastname: string }) => `${user.firstname} ${user.lastname}`

/**
 * Gives every account the name its user has here. `ChatUser.syncedName` is the name the account
 * was last given, so only a changed name is sent. An account is made by the chat's sign in, some
 * time after its ChatUser, and one that is not there yet is left for a later run.
 */
export async function syncNames(homeserver: Homeserver, report: SyncReport): Promise<void> {
    const { ChatUser } = prisma8Of(prisma).orm.public
    const chatUsers = await ChatUser
        .where({ deactivatedAt: null })
        .select('id', 'localpart', 'syncedName')
        .include('user', user => user.select('firstname', 'lastname'))
        .all()
    for (const { id, localpart, syncedName, user } of chatUsers) {
        if (user === null) continue
        const name = nameOf(user)
        if (syncedName === name) continue
        const userId = homeserver.userIdOf(localpart)
        const hasAccount = await homeserver.hasAccount(userId).catch((error: unknown) => {
            report.refuse(`look up ${userId}`, error)
            return false
        })
        if (!hasAccount) continue

        await report.carryOut({
            what: `name ${userId}`,
            run: async () => {
                await homeserver.writeDisplayName(userId, name)
                await orNotFound(ChatUser.whereUnique({ id }).select('id').updateFirst({ syncedName: name }))
            },
        })
    }
}

/**
 * Deactivates the accounts of deleted users. A deleted user's ChatUser stays, without a user, see
 * chat.prisma: that is what says the account is to go. The row is then marked, and kept, so its
 * localpart is never given to another user.
 */
export async function deactivateAccountsOfDeletedUsers(homeserver: Homeserver, report: SyncReport): Promise<void> {
    const leftBehind = await prisma8Of(prisma).orm.public.ChatUser
        .where({ userId: null, deactivatedAt: null })
        .select('id', 'localpart')
        .all()
    for (const { id, localpart } of leftBehind) {
        await report.carryOut({
            what: `deactivate ${homeserver.userIdOf(localpart)}`,
            run: async () => {
                await homeserver.deactivate(localpart)
                await prisma.$transaction(async tx => {
                    const { ChatSpaceMember, ChatUser } = prisma8Of(tx).orm.public
                    await ChatSpaceMember.where({ chatUserId: id }).deleteAndCount()
                    await orNotFound(ChatUser.whereUnique({ id }).select('id').updateFirst({ deactivatedAt: new Date() }))
                })
            },
        })
    }
}
