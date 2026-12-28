import '@ow-server-only'
import { companyUserEmailChangedMail } from './companyUserEmailChangedMail'
import { companyUserPasswordMail } from './companyUserPasswordMail'
import { companyUserAuthContract } from './contract'
import { companyUserSelection } from '@/services/careers/companies/users/constants'
import { implementAccountFlows } from '@/services/accountFlows/implement'
import { endedLoginSessions, staleLoginSessions } from '@/services/auth/invalidateSession'
import { ServiceError } from '@/services/error'
import { prisma as globalPrisma } from '@/prisma-pn-client-instance'
import { companySessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { hashAndEncryptPassword } from '@/auth/passwordHash'
import type { AccountKind } from '@/services/accountFlows/implement'
import type { CompanyUserFiltered } from '@/services/careers/companies/users/types'

/**
 * A company user as a kind of account: where the flows of choosing a password by mail and of
 * verifying an email find a company user's password and email, and what they tell them.
 */
export const companyUserAccountKind = {
    audiences: {
        resetPassword: 'companyresetpassword',
        verifyEmail: 'companyverifyemail',
    },
    readCredentialsUpdatedAt: async (prisma, companyUserId) => {
        const companyUser = await prisma.companyUser.findUnique({
            where: { id: companyUserId },
            select: { active: true, credentials: { select: { credentialsUpdatedAt: true } } },
        })
        if (!companyUser?.active) throw new ServiceError('NOT FOUND', 'Bedriftsbrukeren finnes ikke eller er deaktivert')
        return companyUser.credentials?.credentialsUpdatedAt ?? null
    },
    lockAccount: (prisma, companyUserId) => (
        prisma.$queryRaw`SELECT id FROM "CompanyUser" WHERE id = ${companyUserId} FOR UPDATE`
    ),
    writePassword: async (prisma, companyUserId, data) => {
        const passwordHash = await hashAndEncryptPassword(data.password)
        await prisma.companyUser.update({
            where: { id: companyUserId },
            data: {
                loginSessions: endedLoginSessions(),
                // A company user gets their first password this way too.
                credentials: { upsert: { create: { passwordHash }, update: { passwordHash } } },
            },
        })
    },
    markEmailVerified: async (prisma, companyUserId, email) => {
        await prisma.companyUser.updateMany({
            where: { id: companyUserId, email, emailVerified: null },
            data: { emailVerified: new Date() },
        })
    },
    readEmail: (prisma, companyUserId) => prisma.companyUser.findUniqueOrThrow({
        where: { id: companyUserId },
        select: { email: true, emailVerified: true },
    }),
    writeVerifiedEmail: (prisma, companyUserId, email) => prisma.companyUser.update({
        where: { id: companyUserId },
        data: { email, emailVerified: new Date(), loginSessions: staleLoginSessions },
        select: companyUserSelection,
    }),
    notifyEmailChanged: (companyUser, oldEmail) => companyUserEmailChangedMail.sendOrLog.internalCall({
        data: { companyUser, oldEmail },
    }),
    sendResetPasswordMail: async (email) => {
        const companyUser = await globalPrisma.companyUser.findFirst({
            where: { email, active: true },
            select: { id: true, email: true, firstname: true, company: { select: { name: true } } },
        })
        if (companyUser) await companyUserPasswordMail.send.internalCall({ data: { ...companyUser, reason: 'FORGOTTEN' } })
    },
    accountIdOf: owner => owner.companyUserId,
    sessionTokenOf: (companyUserId, provider, loginSession) => companySessionTokenOf(companyUserId, loginSession),
    messages: {
        verifyEmailLinkSpent: 'Lenken er allerede brukt eller utdatert. Be om en ny fra siden til brukeren.',
        emailTaken: 'E-postadressen tilhører allerede en annen bedriftsbruker.',
    },
} satisfies AccountKind<CompanyUserFiltered>

export const companyUserAccountFlows = implementAccountFlows(companyUserAuthContract.accountFlows, companyUserAccountKind)
