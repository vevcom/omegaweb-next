import '@ow-server-only'
import { accountFlowsContract } from './contract'
import { texts } from './texts'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { verifyJWT } from '@/lib/jwt/jwt'
import { Site } from '@/lib/sites/site'
import logger from '@/lib/logger'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import type { AccountFlowAuthorizer, VerifiedAccount } from './contract'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { ImplementedEntry } from '@/services/serviceContract'
import type { OmegaJWTAudience } from '@/lib/jwt/types'
import type { LanguageText } from '@/lib/languages'
import type { Awaitable } from '@/lib/awaitable'
import type { LoginProvider, LoginSessionOfToken } from '@/auth/nextAuth/sessionToken'
import type { LoginSession } from '@/prisma-generated-pn-types'
import type { JWT } from 'next-auth/jwt'
import type { z } from 'zod'

type Prisma = PrismaPossibleTransaction<false>

/**
 * A kind of account that signs in with a password and is reached at an email: a user, or a
 * company user. The steps of choosing a password by mail and of changing an email with
 * verification are the same for every kind, and are written once in {@link implementAccountFlows}.
 * What differs is where the account is stored, what its tokens are called and what its mails say,
 * and that is what a kind supplies. A login is held on the auth domain and handed on to the sites as
 * a login session, whoever it is of, and the kind says which account of its own that is and supplies the
 * session token a site gets of it.
 *
 * `Verified` is what the kind hands back of an account whose email was just verified.
 */
export type AccountKind<Verified extends VerifiedAccount> = {
    /**
     * The audiences of the kind's tokens. Each kind has its own, so a token for one kind of account
     * can never act on the account with the same id of another kind.
     */
    audiences: {
        resetPassword: OmegaJWTAudience,
        verifyEmail: OmegaJWTAudience,
    },
    /**
     * When the account's password was last set, null for an account that has none yet. Throws
     * NOT FOUND for an account that does not exist or may not sign in.
     */
    readCredentialsUpdatedAt: (prisma: Prisma, accountId: number) => Awaitable<Date | null>,
    /** Holds the account's row until the transaction ends, so neither its email nor its password changes meanwhile. */
    lockAccount: (prisma: Prisma, accountId: number) => Awaitable<unknown>,
    /** Sets the password, and ends the sessions started with the old one. */
    writePassword: (
        prisma: Prisma,
        accountId: number,
        data: z.output<typeof accountFlowsContract.resetPassword.data>,
    ) => Awaitable<void>,
    /** Marks `email` as verified, if it is the account's email and is not verified already. */
    markEmailVerified: (prisma: Prisma, accountId: number, email: string) => Awaitable<void>,
    /** The account's email as it stands. Throws NOT FOUND for an account that does not exist. */
    readEmail: (prisma: Prisma, accountId: number) => Awaitable<{ email: string, emailVerified: Date | null }>,
    /** Makes `email` the account's email, verified now. A taken email fails on the unique constraint. */
    writeVerifiedEmail: (prisma: Prisma, accountId: number, email: string) => Awaitable<Verified>,
    /** Tells the old address of the change, once it has happened. Must not throw. */
    notifyEmailChanged: (verified: Verified, oldEmail: string) => Awaitable<void>,
    /**
     * Sends the password link to the account with this email, and does nothing when there is none.
     * It is run without being awaited, so that how long it takes says nothing of whether there is one.
     */
    sendResetPasswordMail: (email: string, site: Site) => Promise<unknown>,
    /** The account a login session is of, among those of this kind. Null for one of another kind. */
    accountIdOf: (owner: Pick<LoginSession, 'userId' | 'companyUserId'>) => number | null,
    /** The session token of the account, for a site its login session is handed on to. */
    sessionTokenOf: (accountId: number, provider: LoginProvider, loginSession: LoginSessionOfToken) => Promise<JWT>,
    messages: {
        /** A verify email link that was used, or is older than a later verification. */
        verifyEmailLinkSpent: LanguageText,
        /** The email of a verify email link has been taken by another account since it was sent. */
        emailTaken: LanguageText,
    },
}

/**
 * The operations of choosing a password by mail and of verifying an email, for one kind of account,
 * from the kind's implementation of `accountFlowsContract`. A valid token is the entire admission
 * control of each, not the session: it is verified in the operation itself. A token names the
 * account, so there is no sub-resource to own.
 */
export function implementAccountFlows<
    Verified extends VerifiedAccount,
    VerifyTokenMark,
    ResetMark,
    SendMark,
    VerifyEmailMark,
>(
    flows: ImplementedAccountFlows<VerifyTokenMark, ResetMark, SendMark, VerifyEmailMark>,
    kind: AccountKind<Verified>,
) {
    /** What a reset password link says of itself. Whether it still stands is for verifyResetPasswordToken. */
    function readResetPasswordToken(token: string) {
        const payload = verifyJWT(token, kind.audiences.resetPassword)

        if (!payload.sub || !payload.iat) {
            throw new ServiceError('JWT INVALID', texts.resetLinkInvalid)
        }

        return {
            accountId: Number(payload.sub),
            issuedAt: new Date(payload.iat * 1000),
            // Tokens issued before the email claim was added carry none.
            email: typeof payload.email === 'string' ? payload.email : null,
        }
    }

    const verifyResetPasswordToken = defineSubOperation(accountFlowsContract.verifyResetPasswordToken, {
        read: true,
        operation: async ({ prisma, params }) => {
            const { accountId, issuedAt, email } = readResetPasswordToken(params.token)
            const credentialsUpdatedAt = await kind.readCredentialsUpdatedAt(prisma, accountId)

            // The link is spent by the password it sets: it is older than that password from then on.
            if (credentialsUpdatedAt && credentialsUpdatedAt > issuedAt) {
                throw new ServiceError('JWT INVALID', texts.passwordAlreadyChanged)
            }

            // The link is for whoever reads the mail at the address it was sent to. Once the account
            // has left that address, its reader must no longer be able to set the password.
            if (email !== null && email !== (await kind.readEmail(prisma, accountId)).email) {
                throw new ServiceError('JWT INVALID', texts.sentToFormerEmail)
            }

            return { accountId, email }
        },
    }).implement(flows.verifyResetPasswordToken, { ownershipCheck: noSubResource })

    const resetPassword = defineSubOperation(accountFlowsContract.resetPassword, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data, caller }) => {
            // The link is checked and the password written with the account held, or the account could
            // leave the link's address, or the link be used once more, between the two.
            await kind.lockAccount(prisma, readResetPasswordToken(params.token).accountId)
            const { accountId, email } = await verifyResetPasswordToken({ params, prisma, caller })

            await kind.writePassword(prisma, accountId, data)

            // Following the link proves the address, which is the account's, so it need not be verified again.
            if (email) await kind.markEmailVerified(prisma, accountId, email)

            return { accountId }
        },
    }).implement(flows.resetPassword, { ownershipCheck: noSubResource })

    const sendResetPasswordEmail = defineSubOperation(accountFlowsContract.sendResetPasswordEmail, {
        read: false,
        operation: ({ params, data }) => {
            // Not awaited: the response must not wait on the lookup or the mail server, or how long
            // it takes would tell whether an account has this email. Failures are logged, never thrown.
            void kind.sendResetPasswordMail(data.email, Site.of(params.site)).catch((err: unknown) => {
                logger.error(`Failed to send reset password to email '${data.email}'`, { error: err })
            })

            return data.email
        },
    }).implement(flows.sendResetPasswordEmail, { ownershipCheck: noSubResource })

    const verifyEmail = defineSubOperation(accountFlowsContract.verifyEmail, {
        read: false,
        operation: async ({ prisma, params }) => {
            const payload = verifyJWT(params.token, kind.audiences.verifyEmail)

            if (!payload.sub || !payload.email || !payload.iat) {
                throw new ServiceError('JWT INVALID', texts.linkLacksInformation)
            }

            const accountId = Number(payload.sub)
            const email = String(payload.email)

            // Kept to the millisecond it was issued at (see generateVerifyEmailJWT).
            const iat = new Date(Math.round(payload.iat * 1000))

            const stored = await kind.readEmail(prisma, accountId)

            // Only a later verification spends the token. Other writes to the account must not.
            if (stored.emailVerified && iat < stored.emailVerified) {
                throw new ServiceError('JWT INVALID', kind.messages.verifyEmailLinkSpent)
            }

            let verified
            try {
                verified = await kind.writeVerifiedEmail(prisma, accountId, email)
            } catch (error) {
                // The clicker controls the mailbox, so saying the address is taken leaks nothing.
                if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') {
                    throw new ServiceError('DUPLICATE', kind.messages.emailTaken)
                }
                throw error
            }
            await kind.notifyEmailChanged(verified, stored.email)

            return verified
        },
    }).implement(flows.verifyEmail, { ownershipCheck: noSubResource })

    return {
        verifyResetPasswordToken,
        resetPassword,
        sendResetPasswordEmail,
        verifyEmail,
    } as const
}

/** A kind's implementation of `accountFlowsContract`, on a key of its contract. */
type ImplementedAccountFlows<VerifyTokenMark, ResetMark, SendMark, VerifyEmailMark> = {
    readonly verifyResetPasswordToken: ImplementedEntry<
        typeof accountFlowsContract.verifyResetPasswordToken, VerifyTokenMark, AccountFlowAuthorizer, undefined
    >,
    readonly resetPassword: ImplementedEntry<
        typeof accountFlowsContract.resetPassword, ResetMark, AccountFlowAuthorizer, undefined
    >,
    readonly sendResetPasswordEmail: ImplementedEntry<
        typeof accountFlowsContract.sendResetPasswordEmail, SendMark, AccountFlowAuthorizer, undefined
    >,
    readonly verifyEmail: ImplementedEntry<
        typeof accountFlowsContract.verifyEmail, VerifyEmailMark, AccountFlowAuthorizer, undefined
    >,
}

function noSubResource() {
    return true
}
