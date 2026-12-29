import '@ow-server-only'
import { authContract } from './contract'
import { invalidateOneUserSessionData, staleSessions } from './invalidateSession'
import { userLoginProviderSchema } from './loginSessions/schemas'
import { sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { implementAccountFlows } from '@/services/accountFlows/implement'
import { userBasicFields, userPartitions } from '@/services/users/constants'
import { userOperations } from '@/services/users/operations'
import { sendResetPasswordMail } from '@/lib/email/systemMail/resetPassword'
import { sendEmailChangedMail } from '@/lib/email/systemMail/emailChanged'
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
        const user = await prisma8Of(prisma).orm.public.User
            .whereUnique({ id: userId })
            .where(userPartitions.unarchived)
            .select('id')
            .include('credentials', credentials => credentials.select('credentialsUpdatedAt'))
            .firstOrThrow()
        return user.credentials?.credentialsUpdatedAt ?? null
    },
    lockAccount: (prisma, userId) => prisma8Of(prisma).orm.public.User
        .whereUnique({ id: userId })
        .select('id')
        .forUpdate()
        .first(),
    writePassword: async (prisma, userId, data) => {
        await userOperations.updatePassword.internalCall({
            params: { id: userId },
            data,
            prisma,
        })
    },
    markEmailVerified: async (prisma, userId, email) => {
        await prisma8Of(prisma).orm.public.User
            .where({ id: userId, email, emailVerified: null })
            .updateAndCount({ emailVerified: new Date() })
        await invalidateOneUserSessionData(prisma, userId)
    },
    readEmail: (prisma, userId) => prisma8Of(prisma).orm.public.User
        .whereUnique({ id: userId })
        .where(userPartitions.unarchived)
        .select('email', 'emailVerified')
        .firstOrThrow(),
    writeVerifiedEmail: (prisma, userId, email) => orNotFound(
        prisma8Of(prisma).orm.public.User
            .whereUnique({ id: userId })
            .select(...userBasicFields, 'email', 'acceptedTerms')
            .updateFirst({
                emailVerified: new Date(),
                email,
                loginSessions: staleSessions,
            })
    ),
    notifyEmailChanged: sendEmailChangedMail,
    sendResetPasswordMail,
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
