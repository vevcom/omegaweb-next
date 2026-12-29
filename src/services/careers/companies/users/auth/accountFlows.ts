import '@ow-server-only'
import { companyUserAuthContract } from './contract'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { companyUserFields } from '@/services/careers/companies/users/constants'
import { implementAccountFlows } from '@/services/accountFlows/implement'
import { nextRevision } from '@/services/auth/invalidateSession'
import { ServiceError } from '@/services/error'
import { prisma as globalPrisma } from '@/prisma-pn-client-instance'
import { companySessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { hashAndEncryptPassword } from '@/auth/passwordHash'
import { sendCompanyUserPasswordMail } from '@/lib/email/systemMail/companyUserPassword'
import { sendCompanyUserEmailChangedMail } from '@/lib/email/systemMail/companyUserEmail'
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
        const companyUser = await prisma8Of(prisma).orm.public.CompanyUser
            .whereUnique({ id: companyUserId })
            .select('active')
            .include('credentials', credentials => credentials.select('credentialsUpdatedAt'))
            .first()
        if (!companyUser?.active) throw new ServiceError('NOT FOUND', 'Bedriftsbrukeren finnes ikke eller er deaktivert')
        return companyUser.credentials?.credentialsUpdatedAt ?? null
    },
    lockAccount: (prisma, companyUserId) => prisma8Of(prisma).orm.public.CompanyUser
        .whereUnique({ id: companyUserId })
        .select('id')
        .forUpdate()
        .first(),
    writePassword: async (prisma, companyUserId, data) => {
        const passwordHash = await hashAndEncryptPassword(data.password)
        const { CompanyUser, CompanyUserCredentials } = prisma8Of(prisma).orm.public
        await orNotFound(CompanyUser.whereUnique({ id: companyUserId }).select('id').updateFirst({
            loginSessions: sessions => sessions.where({ endedAt: null }).updateAll({ endedAt: new Date() }),
        }))
        // A company user gets their first password this way too.
        await CompanyUserCredentials.select('companyUserId').upsert({
            create: { companyUserId, passwordHash },
            update: { passwordHash },
            conflictOn: ['companyUserId'],
        })
    },
    markEmailVerified: async (prisma, companyUserId, email) => {
        await prisma8Of(prisma).orm.public.CompanyUser
            .where({ id: companyUserId, email, emailVerified: null })
            .updateAndCount({ emailVerified: new Date() })
    },
    readEmail: (prisma, companyUserId) => prisma8Of(prisma).orm.public.CompanyUser
        .whereUnique({ id: companyUserId })
        .select('email', 'emailVerified')
        .firstOrThrow(),
    writeVerifiedEmail: (prisma, companyUserId, email) => orNotFound(
        prisma8Of(prisma).orm.public.CompanyUser
            .whereUnique({ id: companyUserId })
            .select(...companyUserFields)
            .updateFirst({
                email,
                emailVerified: new Date(),
                loginSessions: sessions => sessions.updateAll(nextRevision),
            })
    ),
    notifyEmailChanged: sendCompanyUserEmailChangedMail,
    sendResetPasswordMail: async (email) => {
        const companyUser = await prisma8Of(globalPrisma).orm.public.CompanyUser
            .where({ email, active: true })
            .select('id', 'email', 'firstname')
            .include('company', company => company.select('name'))
            .first()
        if (companyUser) await sendCompanyUserPasswordMail(linked('CompanyUser', companyUser))
    },
    accountIdOf: owner => owner.companyUserId,
    sessionTokenOf: (companyUserId, provider, loginSession) => companySessionTokenOf(companyUserId, loginSession),
    messages: {
        verifyEmailLinkSpent: 'Lenken er allerede brukt eller utdatert. Be om en ny fra siden til brukeren.',
        emailTaken: 'E-postadressen tilhører allerede en annen bedriftsbruker.',
    },
} satisfies AccountKind<CompanyUserFiltered>

export const companyUserAccountFlows = implementAccountFlows(companyUserAuthContract.accountFlows, companyUserAccountKind)
