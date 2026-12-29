import '@ow-server-only'
import { companyUserContract } from './contract'
import { companyUserFields } from './constants'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation } from '@/services/serviceOperation'
import { prismaErrorCodeOf } from '@/prisma/errorCode'
import { nextRevision } from '@/services/auth/invalidateSession'
import { ServiceError } from '@/services/error'
import { sendCompanyUserPasswordMail } from '@/lib/email/systemMail/companyUserPassword'
import logger from '@/lib/logger'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { CompanyUserFiltered, CompanyUserWithCompany } from './types'

/** A company user's email is what they sign in with, so two cannot share one. */
async function refusingTakenEmail<Result>(write: () => Promise<Result>): Promise<Result> {
    try {
        return await write()
    } catch (error) {
        if (prismaErrorCodeOf(error) === 'P2002') {
            throw new ServiceError('DUPLICATE', 'E-postadressen tilhører allerede en bedriftsbruker.')
        }
        throw error
    }
}

/** What the authorizers of a company user's operations need of them: the user and the company they belong to. */
async function ownershipOf(prisma: PrismaPossibleTransaction<false>, companyUserId: number) {
    const { companyId } = await prisma8Of(prisma).orm.public.CompanyUser
        .whereUnique({ id: companyUserId })
        .select('companyId')
        .firstOrThrow()
    return { companyId, companyUserId }
}

export const companyUserOperations = {
    readOfCompany: defineOperation(companyUserContract.readOfCompany, {
        read: true,
        authorizerData: ({ params }) => ({ companyId: params.companyId }),
        operation: async ({ prisma, params }): Promise<CompanyUserFiltered[]> => {
            const companyUsers = await prisma8Of(prisma).orm.public.CompanyUser
                .select(...companyUserFields)
                .where({ companyId: params.companyId })
                .orderBy([
                    ({ firstname }) => firstname.asc(),
                    ({ lastname }) => lastname.asc(),
                    ({ id }) => id.asc(),
                ])
                .all()
            const [admins, others] = [true, false].map(admin => companyUsers.filter(user => user.admin === admin))
            return [...admins, ...others]
        },
    }),

    read: defineOperation(companyUserContract.read, {
        read: true,
        authorizerData: ({ prisma, params }) => ownershipOf(prisma, params.id),
        operation: async ({ prisma, params }): Promise<CompanyUserWithCompany> => {
            const companyUser = await prisma8Of(prisma).orm.public.CompanyUser
                .whereUnique({ id: params.id })
                .select(...companyUserFields)
                .include('company', company => company.select('id', 'name'))
                .include('credentials', credentials => credentials.select('credentialsUpdatedAt'))
                .firstOrThrow()
            return linked('CompanyUser', companyUser)
        },
    }),

    /**
     * Registers a person as a user of the company. The company user has no password yet, so they
     * are mailed the link to choose one by, which is how they sign in the first time.
     */
    create: defineOperation(companyUserContract.create, {
        read: false,
        authorizerData: ({ params }) => ({ companyId: params.companyId }),
        operation: async ({ prisma, params, data }): Promise<CompanyUserFiltered> => {
            const { company, ...companyUser } = linked('CompanyUser', await refusingTakenEmail(
                () => prisma8Of(prisma).orm.public.CompanyUser
                    .select(...companyUserFields)
                    .include('company', companyOfUser => companyOfUser.select('name'))
                    .create({ ...data, companyId: params.companyId })
            ))

            // Not awaited: the company user exists either way, and the link can be sent again from their page.
            void sendCompanyUserPasswordMail({ ...companyUser, company }).catch((error: unknown) => {
                logger.error(`Failed to send the password link to the new company user ${companyUser.id}`, { error })
            })

            return companyUser
        },
    }),

    update: defineOperation(companyUserContract.update, {
        read: false,
        authorizerData: ({ prisma, params }) => ownershipOf(prisma, params.id),
        operation: ({ prisma, params, data }): Promise<CompanyUserFiltered> => orNotFound(
            prisma8Of(prisma).orm.public.CompanyUser
                .whereUnique({ id: params.id })
                .select(...companyUserFields)
                .updateFirst({ ...data, loginSessions: sessions => sessions.updateAll(nextRevision) })
        ),
    }),

    /** Whether the company user is an admin of the company, and whether they may act for it at all. */
    updateRole: defineOperation(companyUserContract.updateRole, {
        read: false,
        authorizerData: ({ prisma, params }) => ownershipOf(prisma, params.id),
        operation: ({ prisma, params, data }): Promise<CompanyUserFiltered> => orNotFound(
            prisma8Of(prisma).orm.public.CompanyUser
                .whereUnique({ id: params.id })
                .select(...companyUserFields)
                .updateFirst({
                    ...data,
                    // The role is carried by the session, so a change ends the sessions that carry the old one.
                    loginSessions: sessions => sessions.where({ endedAt: null }).updateAll({ endedAt: new Date() }),
                })
        ),
    }),

    destroy: defineOperation(companyUserContract.destroy, {
        read: false,
        authorizerData: ({ prisma, params }) => ownershipOf(prisma, params.id),
        operation: async ({ prisma, params }) => {
            await orNotFound(
                prisma8Of(prisma).orm.public.CompanyUser.whereUnique({ id: params.id }).select('id').deleteFirst()
            )
        },
    }),
} as const
