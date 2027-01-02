import '@ow-server-only'
import { companyUserPasswordMail } from './companyUserPasswordMail'
import { companyUserVerifyEmailMail } from './companyUserVerifyEmailMail'
import { companyUserAuthContract } from './contract'
import { companyUserAccountFlows } from './accountFlows'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { decryptAndComparePassword } from '@/auth/passwordHash'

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
            const { companyId } = await prisma.companyUser.findUniqueOrThrow({
                where: { id: params.id },
                select: { companyId: true },
            })
            return { companyId, companyUserId: params.id }
        },
        operation: async ({ prisma, params }) => {
            const companyUser = await prisma.companyUser.findUniqueOrThrow({
                where: { id: params.id },
                select: { id: true, email: true, firstname: true, active: true, company: { select: { name: true } } },
            })
            if (!companyUser.active) {
                throw new ServiceError('BAD PARAMETERS', 'En deaktivert bruker kan ikke logge inn. Aktiver brukeren først.')
            }
            await companyUserPasswordMail.send.internalCall({ data: { ...companyUser, reason: 'LINK_ASKED_FOR' } })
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
            const { companyId } = await prisma.companyUser.findUniqueOrThrow({
                where: { id: params.id },
                select: { companyId: true },
            })
            return {
                companyId,
                companyUserId: params.id,
                callerCompanyUserId: params.changedByCompanyUserId,
            }
        },
        operation: async ({ prisma, params, data }) => {
            const companyUser = await prisma.companyUser.findUniqueOrThrow({
                where: { id: params.id },
                select: {
                    id: true,
                    firstname: true,
                    email: true,
                    emailVerified: true,
                    credentials: { select: { passwordHash: true } },
                },
            })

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

            const taken = await prisma.companyUser.findFirst({
                where: { email: data.email, NOT: { id: companyUser.id } },
                select: { id: true },
            })
            if (taken) throw new ServiceError('DUPLICATE', 'E-postadressen tilhører allerede en bedriftsbruker.')

            await companyUserVerifyEmailMail.send.internalCall({ data: { companyUser, newEmail: data.email } })
            return { verified: false, email: data.email }
        },
    }),

    /** `sendResetPasswordEmail` is asked for by whoever types an email, and answers a wrong one as a right one. */
    accountFlows: companyUserAccountFlows,
} as const
