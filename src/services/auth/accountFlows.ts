import '@ow-server-only'
import { authContract } from './contract'
import { invalidateOneUserSessionData, staleLoginSessions } from './invalidateSession'
import { userLoginProviderSchema } from './loginSessions/schemas'
import { resetPasswordMail } from './resetPasswordMail'
import { sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { implementAccountFlows } from '@/services/accountFlows/implement'
import { userBasicSelection, userPartitions } from '@/services/users/constants'
import { userOperations } from '@/services/users/operations'
import { emailChangedMail } from '@/services/users/emailChangedMail'
import type { AccountKind } from '@/services/accountFlows/implement'
import type { UserBasicWithEmail } from '@/services/users/types'

/**
 * A user as a kind of account: where the flows of choosing a password by mail and of verifying an
 * email find a user's password and email, and what they tell the user.
 */
export const userAccountKind = {
    audiences: {
        resetPassword: 'resetpassword',
        verifyEmail: 'verifyemail',
    },
    readCredentialsUpdatedAt: async (prisma, userId) => {
        const user = await prisma.user.findUniqueOrThrow({
            where: {
                id: userId,
                ...userPartitions.unarchived,
            },
            select: {
                credentials: { select: { credentialsUpdatedAt: true } },
            },
        })
        return user.credentials?.credentialsUpdatedAt ?? null
    },
    lockAccount: (prisma, userId) => prisma.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`,
    writePassword: async (prisma, userId, data) => {
        await userOperations.updatePassword.internalCall({
            params: { id: userId },
            data,
            prisma,
        })
    },
    markEmailVerified: async (prisma, userId, email) => {
        await prisma.user.updateMany({
            where: { id: userId, email, emailVerified: null },
            data: { emailVerified: new Date() },
        })
        await invalidateOneUserSessionData(prisma, userId)
    },
    readEmail: (prisma, userId) => userOperations.read.internalCall({ params: { id: userId }, prisma }),
    writeVerifiedEmail: (prisma, userId, email) => prisma.user.update({
        where: { id: userId },
        data: {
            emailVerified: new Date(),
            email,
            loginSessions: staleLoginSessions,
        },
        select: {
            ...userBasicSelection,
            email: true,
            acceptedTerms: true,
        },
    }),
    notifyEmailChanged: (user, oldEmail) => emailChangedMail.sendOrLog.internalCall({ data: { user, oldEmail } }),
    sendResetPasswordMail: async (email, site) => {
        const user = await userOperations.readOrNull.internalCall({ params: { email } })
        if (user) await resetPasswordMail.send.internalCall({ data: { user, site } })
    },
    accountIdOf: owner => owner.userId,
    sessionTokenOf: (userId, provider, loginSession) => (
        sessionTokenOf(userId, userLoginProviderSchema.parse(provider), loginSession)
    ),
    messages: {
        verifyEmailLinkSpent: 'Lenken er allerede brukt eller utdatert. Be om en ny e-post fra registreringssiden.',
        emailTaken: 'E-postadressen tilhører allerede en annen bruker. Hadde du bruker på gamle ' +
            'Omegaveven med denne adressen, velg «Koble til eksisterende bruker» på registreringssiden.',
    },
} satisfies AccountKind<UserBasicWithEmail>

export const userAccountFlows = implementAccountFlows(authContract.accountFlows, userAccountKind)
