import '@ow-server-only'
import { companyUserContract } from './contract'
import {
    companyUserFoundOrdering,
    companyUserFoundSelection,
    companyUserOrdering,
    companyUserSearchLimit,
    companyUserSelection,
    companyUserWithCompanySelection,
} from './constants'
import { defineOperation } from '@/services/serviceOperation'
import { endedLoginSessions, staleLoginSessions } from '@/services/auth/invalidateSession'
import { ServiceError } from '@/services/error'
import { sendCompanyUserPasswordMail } from '@/lib/email/systemMail/companyUserPassword'
import logger from '@/lib/logger'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { CompanyUserFiltered, CompanyUserFound, CompanyUserWithCompany } from './types'

/** A company user's email is what they sign in with, so two cannot share one. */
async function refusingTakenEmail<Result>(write: () => Promise<Result>): Promise<Result> {
    try {
        return await write()
    } catch (error) {
        if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') {
            throw new ServiceError('DUPLICATE', 'E-postadressen tilhører allerede en bedriftsbruker.')
        }
        throw error
    }
}

/** What the authorizers of a company user's operations need of them: the user and the company they belong to. */
async function ownershipOf(prisma: PrismaPossibleTransaction<false>, companyUserId: number) {
    const { companyId } = await prisma.companyUser.findUniqueOrThrow({
        where: { id: companyUserId },
        select: { companyId: true },
    })
    return { companyId, companyUserId }
}

export const companyUserOperations = {
    readOfCompany: defineOperation(companyUserContract.readOfCompany, {
        read: true,
        authorizerData: ({ params }) => ({ companyId: params.companyId }),
        operation: ({ prisma, params }): Promise<CompanyUserFiltered[]> => prisma.companyUser.findMany({
            where: { companyId: params.companyId },
            orderBy: companyUserOrdering,
            select: companyUserSelection,
        }),
    }),

    read: defineOperation(companyUserContract.read, {
        read: true,
        authorizerData: ({ prisma, params }) => ownershipOf(prisma, params.id),
        operation: ({ prisma, params }): Promise<CompanyUserWithCompany> => prisma.companyUser.findUniqueOrThrow({
            where: { id: params.id },
            select: companyUserWithCompanySelection,
        }),
    }),

    searchAcrossCompanies: defineOperation(companyUserContract.searchAcrossCompanies, {
        read: true,
        operation: ({ prisma, params }): Promise<CompanyUserFound[]> => prisma.companyUser.findMany({
            where: { AND: everyWordInNameOrEmail(params.query) },
            orderBy: companyUserFoundOrdering,
            take: companyUserSearchLimit,
            select: companyUserFoundSelection,
        }),
    }),

    /**
     * Registers a person as a user of the company. The company user has no password yet, so they
     * are mailed the link to choose one by, which is how they sign in the first time.
     */
    create: defineOperation(companyUserContract.create, {
        read: false,
        authorizerData: ({ params }) => ({ companyId: params.companyId }),
        operation: async ({ prisma, params, data }): Promise<CompanyUserFiltered> => {
            const { company, ...companyUser } = await refusingTakenEmail(
                () => prisma.companyUser.create({
                    data: { ...data, companyId: params.companyId },
                    select: { ...companyUserSelection, company: { select: { name: true } } },
                })
            )

            // Not awaited: the company user exists either way, and the link can be sent again from their page.
            void sendCompanyUserPasswordMail({ ...companyUser, company }, 'REGISTERED').catch((error: unknown) => {
                logger.error(`Failed to send the password link to the new company user ${companyUser.id}`, { error })
            })

            return companyUser
        },
    }),

    update: defineOperation(companyUserContract.update, {
        read: false,
        authorizerData: ({ prisma, params }) => ownershipOf(prisma, params.id),
        operation: ({ prisma, params, data }): Promise<CompanyUserFiltered> => prisma.companyUser.update({
            where: { id: params.id },
            data: { ...data, loginSessions: staleLoginSessions },
            select: companyUserSelection,
        }),
    }),

    /** Whether the company user is an admin of the company, and whether they may act for it at all. */
    updateRole: defineOperation(companyUserContract.updateRole, {
        read: false,
        authorizerData: ({ prisma, params }) => ownershipOf(prisma, params.id),
        operation: ({ prisma, params, data }): Promise<CompanyUserFiltered> => prisma.companyUser.update({
            where: { id: params.id },
            // The role is carried by the session, so a change ends the sessions that carry the old one.
            data: { ...data, loginSessions: endedLoginSessions() },
            select: companyUserSelection,
        }),
    }),

    destroy: defineOperation(companyUserContract.destroy, {
        read: false,
        authorizerData: ({ prisma, params }) => ownershipOf(prisma, params.id),
        operation: async ({ prisma, params }) => {
            await prisma.companyUser.delete({ where: { id: params.id } })
        },
    }),
} as const

function everyWordInNameOrEmail(query: string): Prisma.CompanyUserWhereInput[] {
    return query.split(/\s+/).map(word => {
        const contains = { contains: withoutWildcards(word), mode: 'insensitive' } as const
        return { OR: [{ firstname: contains }, { lastname: contains }, { email: contains }] }
    })
}

/** `contains` becomes an ILIKE, in which `%`, `_` and the backslash mean something unless escaped. */
function withoutWildcards(word: string) {
    return word.replace(/[\\%_]/g, '\\$&')
}
