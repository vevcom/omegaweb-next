import '@ow-server-only'
import { readJWTPayload } from '@/jwt/jwtReadUnsecure'
import { feideAccountOperations } from '@/services/auth/feideAccounts/operations'
import { staleLoginSessions } from '@/services/auth/invalidateSession'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'
import { userBasicSelection, userPartitions } from '@/services/users/constants'
import { vevenMailAddressOperations } from '@/services/users/vevenMailAddress'
import { unreachableUsernames } from '@/lib/sites/userPath'
import logger from '@/lib/logger'
import type { UserBasic, UserFiltered } from '@/services/users/types'
import type { PrismaClient } from '@/prisma-generated-pn-client'
import type { Adapter, AdapterUser, AdapterAccount } from 'next-auth/adapters'

/**
 * Utility function for converting a user object to
 * be compatible with next auths `AdapterUser` type.
 *
 * @param user - User of the type used in veven.
 * @returns User object of the type `AdapterUser`.
 */
function convertToAdapterUser(user: UserBasic & Pick<UserFiltered, 'email' | 'emailVerified'>): AdapterUser {
    return {
        ...user,
        id: String(user.id),
    }
}

const adapterUserSelection = {
    ...userBasicSelection,
    email: true,
    emailVerified: true,
} as const

/**
 * Utility function for generating a unique username for a user based on apreferred username.
 * This function will return the preferred username if it's not taken.
 * If the username is taken it will use the users lastname to make the username unique.
 * If the username is still not unique it will add a number to the end.
 *
 * @param prisma - Prisma client to use for connecting to to the db.
 * @param preferredUsername - The preffered username.
 * @param lastname - Lastname of the user.
 * @returns A username guaranteed to be unique in the db.
 */
async function generateUsername(prisma: PrismaClient, preferredUsername: string, lastname: string): Promise<string> {
    const results = await prisma.user.findMany({
        where: {
            username: {
                // Prisma makes this the pattern of a LIKE as it is, where these characters have a meaning.
                startsWith: preferredUsername.replace(/[\\%_]/g, '\\$&')
            }
        },
        select: {
            username: true
        }
    })

    const takenUsernames = new Set([...unreachableUsernames, ...results.map(dbuser => dbuser.username)])
    let username = preferredUsername

    if (!takenUsernames.has(username)) {
        return username
    }

    const lastlastname = lastname.trim().toLowerCase().split(/\s+/).pop() || ''

    // Find overlap in lastlastname
    let overlap = 0
    for (let i = lastlastname.length; i >= 1; i--) {
        if (username.slice(-i) === lastlastname.slice(0, i)) {
            overlap = i
            break
        }
    }

    for (let i = overlap; i < lastlastname.length; i++) {
        username = `${username}${lastlastname[i]}`
        if (!takenUsernames.has(username)) {
            return username
        }
    }

    let number = 1
    while (takenUsernames.has(`${username}${number}`)) number++

    return `${username}${number}`
}

export default function VevenAdapter(prisma: PrismaClient): Adapter {
    return {
        async createUser(user: AdapterUser) {
            if (!user.username || !user.firstname || !user.lastname) {
                throw new Error()
            }

            // A Feide login is never matched to an existing user by username: the username is
            // derived from the email local part, which any Feide institution can issue. Migrated
            // users that the exact email match misses claim their user through /link-ow-user.
            const username = await generateUsername(prisma, user.username.toLowerCase(), user.lastname)

            const { email, firstname, lastname } = user
            const createdUser = await prisma.$transaction(async tx => {
                const newUser = await tx.user.create({
                    data: {
                        email,
                        firstname,
                        lastname,
                        username,
                        emailVerified: null,
                        createdByFeideLoginOnOmegawebNext: true,
                        bioParagraph: { create: {} },
                        ledgerAccount: {
                            create: { type: 'USER' },
                        },
                    },
                    select: adapterUserSelection,
                })
                await notificationSubscriptionOperations.internal.subscribeNewUser.internalCall({
                    prisma: tx,
                    params: { userId: newUser.id },
                })
                return newUser
            })

            // The user exists either way: one left without an address is given it by the mail worker.
            await vevenMailAddressOperations.internal.createDefault.internalCall({
                params: { id: createdUser.id },
            }).catch((error: unknown) => {
                logger.warn(`Could not give the new user ${createdUser.username} a mail address`, { error })
            })

            return convertToAdapterUser(createdUser)
        },

        async getUser(id) {
            const user = await prisma.user.findUnique({
                where: { id: Number(id), ...userPartitions.unarchived },
                select: adapterUserSelection,
            })

            return user && convertToAdapterUser(user)
        },

        async getUserByEmail(email) {
            const user = await prisma.user.findUnique({
                where: { email, ...userPartitions.unarchived },
                select: adapterUserSelection,
            })

            if (user) {
                return convertToAdapterUser(user)
            }

            const account = await prisma.feideAccount.findUnique({
                where: {
                    email,
                    user: userPartitions.unarchived,
                },
                include: {
                    user: {
                        select: adapterUserSelection,
                    },
                },
            })
            if (!account) return null

            return convertToAdapterUser(account.user)
        },

        async getUserByAccount({ providerAccountId, provider }) {
            if (provider !== 'feide') {
                throw new Error('Unsupported provider')
            }

            const user = await feideAccountOperations.readUser.internalCall({
                params: { feideAccountId: providerAccountId },
            })

            return user && convertToAdapterUser(user)
        },

        async updateUser(user) {
            const updatedUser = await prisma.user.update({
                where: {
                    id: Number(user.id),
                },
                data: {
                    firstname: user.firstname,
                    lastname: user.lastname,
                    loginSessions: staleLoginSessions,
                },
                select: adapterUserSelection,
            })

            return convertToAdapterUser(updatedUser)
        },

        async linkAccount(account: AdapterAccount) {
            if (!account.expires_at || !account.id_token) {
                throw new Error('Missing required fields in account')
            }

            const tokenData = readJWTPayload<{ email: string }>(account.id_token)

            const feideAccount = await feideAccountOperations.create.internalCall({
                data: {
                    id: account.providerAccountId,
                    expiresAt: new Date(account.expires_at * 1000),
                    issuedAt: new Date(tokenData.iat * 1000),
                    userId: Number(account.userId),
                    email: tokenData.email,
                },
            })

            logger.info(
                `Linking user account with ID '${account.id}' and email ${tokenData.email} ` +
                `to Feide account with ID ${feideAccount.id}.`
            )
        },
        deleteUser() {
            throw new Error('Delete user from next auth is not implemented')
        },
        unlinkAccount() {
            throw new Error('Unlink account from next auth is not implemented')
        },
        createSession() {
            throw new Error('Create session from next auth is not implemented')
        },
        getSessionAndUser() {
            throw new Error('Get session and user from next auth is not implemented')
        },
        updateSession() {
            throw new Error('Update session from next auth is not implemented')
        },
        deleteSession() {
            throw new Error('Delete session from next auth is not implemented')
        },
        createVerificationToken() {
            throw new Error('Create verification token from next auth is not implemented')
        },
        useVerificationToken() {
            throw new Error('Use verification token from next auth is not implemented')
        },
    }
}
