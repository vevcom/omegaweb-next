import '@ow-server-only'
import { companyUserAuthContract } from './contract'
import { companyUserAccountFlows } from './accountFlows'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { sendCompanyUserPasswordMail } from '@/lib/email/systemMail/companyUserPassword'
import { sendCompanyUserVerifyEmail } from '@/lib/email/systemMail/companyUserEmail'
import { decryptAndComparePassword } from '@/auth/passwordHash'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

/** How a company user gets and keeps the means to sign in: their password and their email. */
export const companyUserAuthOperations = {
    /**
     * Mails the company user a link to choose a password by. It is how they sign in the first time,
     * and how a forgotten password is replaced. Sent on behalf of the company user by someone who
     * may manage them, where `sendResetPasswordEmail` is asked for by whoever types an email.
     */
    sendPasswordLink: defineOperation(companyUserAuthContract.sendPasswordLink, {
        read: false,
        authorizerData: async ({ prisma, params }) => {
            const { companyId } = await companyOf(prisma, params.id)
            return { companyId, companyUserId: params.id }
        },
        operation: async ({ prisma, params }) => {
            const companyUser = linked('CompanyUser', await prisma8Of(prisma).orm.public.CompanyUser
                .whereUnique({ id: params.id })
                .select('id', 'email', 'firstname', 'active')
                .include('company', company => company.select('name'))
                .firstOrThrow())
            if (!companyUser.active) {
                throw new ServiceError('BAD PARAMETERS', 'En deaktivert bruker kan ikke logge inn. Aktiver brukeren først.')
            }
            await sendCompanyUserPasswordMail(companyUser)
            return companyUser.email
        },
    }),

    /**
     * Asks to change the email of a company user. The new email is not theirs until they have
     * followed the link sent to it, so nothing changes here.
     */
    registerNewEmail: defineOperation(companyUserAuthContract.registerNewEmail, {
        read: false,
        authorizerData: async ({ prisma, params }) => {
            const { companyId } = await companyOf(prisma, params.id)
            return {
                companyId,
                companyUserId: params.id,
                callerCompanyUserId: params.changedByCompanyUserId,
            }
        },
        operation: async ({ prisma, params, data }) => {
            const { CompanyUser } = prisma8Of(prisma).orm.public
            const companyUser = await CompanyUser
                .whereUnique({ id: params.id })
                .select('id', 'firstname', 'email', 'emailVerified')
                .include('credentials', credentials => credentials.select('passwordHash'))
                .firstOrThrow()

            if (data.email === companyUser.email && companyUser.emailVerified) {
                return { verified: true, email: data.email }
            }

            // The password link goes to the email, so a company user changing their own must give their
            // password. Those who manage the user are not asked: they can send that link anyway.
            const changesOwn = params.changedByCompanyUserId === companyUser.id
            if (changesOwn && companyUser.credentials && !(
                data.currentPassword
                && await decryptAndComparePassword(data.currentPassword, companyUser.credentials.passwordHash)
            )) {
                throw new ServiceError('BAD PARAMETERS', 'Feil passord.')
            }

            const taken = await CompanyUser
                .select('id')
                .where({ email: data.email })
                .where(({ id }) => id.neq(companyUser.id))
                .first()
            if (taken) throw new ServiceError('DUPLICATE', 'E-postadressen tilhører allerede en bedriftsbruker.')

            await sendCompanyUserVerifyEmail(companyUser, data.email)
            return { verified: false, email: data.email }
        },
    }),

    /** `sendResetPasswordEmail` is asked for by whoever types an email, and answers a wrong one as a right one. */
    accountFlows: companyUserAccountFlows,
} as const

function companyOf(prisma: PrismaPossibleTransaction<false>, companyUserId: number) {
    return prisma8Of(prisma).orm.public.CompanyUser
        .whereUnique({ id: companyUserId })
        .select('companyId')
        .firstOrThrow()
}
