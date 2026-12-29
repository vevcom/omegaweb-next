import '@ow-server-only'
import { authContract } from './contract'
import { linkFeideAccountClaimsSchema } from './schemas'
import { moveFeideAccountToUser } from './feideAccounts/move'
import { userAccountFlows } from './accountFlows'
import { Site } from '@/lib/sites/site'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { userBasicFields, userPartitions } from '@/services/users/constants'
import { sendLinkFeideAccountMail } from '@/lib/email/systemMail/linkFeideAccount'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { verifyJWT } from '@/lib/jwt/jwt'
import { feideEmailDomainsTrustedAsVerified } from '@/lib/feide/constants'
import logger from '@/lib/logger'
import { or } from '@prisma/orm-postgres/orm-client'

/** Verifies and reads the claims of a link Feide account token. */
function readLinkFeideAccountClaims(token: string) {
    const claims = linkFeideAccountClaimsSchema.safeParse(verifyJWT(token, 'linkfeideaccount'))

    if (!claims.success) {
        throw new ServiceError('JWT INVALID', 'Lenken mangler påkrevd informasjon')
    }

    return claims.data
}

export const authOperations = {
    accountFlows: userAccountFlows,

    sendLinkFeideAccountEmail: defineOperation(authContract.sendLinkFeideAccountEmail, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, data, params }) => {
            // Only a user created by a Feide login that has not completed registration may ask
            // to be moved onto a migrated user - any other user asking, such as a migrated user
            // the Feide login was linked to by email, would end with that user being deleted.
            const { User } = prisma8Of(prisma).orm.public
            const feideUser = await User
                .whereUnique({ id: params.userId })
                .select('id', 'firstname', 'lastname', 'acceptedTerms', 'createdByFeideLoginOnOmegawebNext')
                .include('credentials', credentials => credentials.select('userId'))
                .include('feideAccount', feideAccount => feideAccount.select('id', 'email'))
                .firstOrThrow()

            if (
                !feideUser.feideAccount ||
                !feideUser.createdByFeideLoginOnOmegawebNext ||
                feideUser.credentials ||
                feideUser.acceptedTerms
            ) {
                throw new ServiceError(
                    'DISSALLOWED',
                    'Bare en ny Feide-innlogging som ikke har fullført registreringen kan kobles til en gammel bruker.'
                )
            }

            const usernameOrEmail = data.usernameOrEmail.trim().toLowerCase()

            // The response is the same whether the user was found or not, so this endpoint
            // cannot be used to probe which users exist or are still unclaimed.
            const targetUser = await User
                .where(({ username, email }) => or(username.eq(usernameOrEmail), email.eq(usernameOrEmail)))
                .where(({ feideAccount }) => feideAccount.none())
                .where(({ credentials }) => credentials.none())
                .where(userPartitions.unarchived)
                .where(({ id }) => id.neq(feideUser.id))
                .select(...userBasicFields, 'email')
                .first()

            if (targetUser) {
                try {
                    await sendLinkFeideAccountMail(targetUser, {
                        userId: feideUser.id,
                        feideAccountId: feideUser.feideAccount.id,
                        name: `${feideUser.firstname} ${feideUser.lastname}`,
                        email: feideUser.feideAccount.email,
                    }, Site.of(params.site))
                } catch (err) {
                    logger.error(`Failed to send link feide account mail to user '${targetUser.username}'`, { error: err })
                }
            }

            return data.usernameOrEmail
        }
    }),

    /**
     * Reads how the Feide login of a user was matched to a user, so registration can tell them
     * whether it was linked to their existing user or a new user was created. Returns null if
     * the user has no Feide account.
     */
    readFeideLoginMatch: defineOperation(authContract.readFeideLoginMatch, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }) => {
            const user = await prisma8Of(prisma).orm.public.User
                .whereUnique({ id: params.userId })
                .select('createdByFeideLoginOnOmegawebNext')
                .include('feideAccount', feideAccount => feideAccount.select('email'))
                .firstOrThrow()

            if (!user.feideAccount) return null

            const feideEmailDomain = user.feideAccount.email.split('@').pop() ?? ''

            return {
                feideEmail: user.feideAccount.email,
                feideEmailTrustedAsVerified: feideEmailDomainsTrustedAsVerified.includes(feideEmailDomain),
                createdByFeideLoginOnOmegawebNext: user.createdByFeideLoginOnOmegawebNext,
            }
        }
    }),

    verifyLinkFeideAccountToken: defineOperation(authContract.verifyLinkFeideAccountToken, {
        read: true,
        operation: async ({ prisma, params }) => {
            const claims = readLinkFeideAccountClaims(params.token)

            const targetUser = await prisma8Of(prisma).orm.public.User
                .whereUnique({ id: claims.targetUserId })
                .where(userPartitions.unarchived)
                .select('username')
                .firstOrThrow()

            // What is shown comes from the signed claims, so it is exactly the identity the
            // confirmation moves - not whatever the users look like now.
            return {
                targetUsername: targetUser.username,
                feideName: claims.feideName,
                feideEmail: claims.feideEmail,
            }
        }
    }),

    linkFeideAccount: defineOperation(authContract.linkFeideAccount, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const claims = readLinkFeideAccountClaims(params.token)

            await moveFeideAccountToUser(prisma, {
                fromUserId: claims.feideUserId,
                toUserId: claims.targetUserId,
                feideAccountId: claims.feideAccountId,
            })

            return await prisma8Of(prisma).orm.public.User
                .whereUnique({ id: claims.targetUserId })
                .select('username')
                .firstOrThrow()
        }
    }),

    adminLinkFeideAccount: defineOperation(authContract.adminLinkFeideAccount, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const { User } = prisma8Of(prisma).orm.public
            const fromUser = await User
                .where({ username: data.fromUsername.trim().toLowerCase() })
                .select('id')
                .firstOrThrow()
            const toUser = await User
                .where({ username: data.toUsername.trim().toLowerCase() })
                .select('id', 'username')
                .firstOrThrow()

            // An administrator merges duplicates however far the duplicate got, so it may have
            // finished registering. Its credentials and terms go with it.
            await moveFeideAccountToUser(prisma, {
                fromUserId: fromUser.id,
                toUserId: toUser.id,
                allowFinishedRegistration: true,
            })

            return { username: toUser.username }
        }
    }),
} as const
