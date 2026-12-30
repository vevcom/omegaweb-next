import '@ow-server-only'
import { applicationContract } from './contract'
import { lockApplicationsOfUsers, renumberApplicationPriorities } from './renumberPriorities'
import { ServiceError } from '@/services/error'
import { applyReordering } from '@/lib/reordering'
import { defineOperation } from '@/services/serviceOperation'
import type { Prisma } from '@/prisma-generated-pn-types'

const applicationWhere = ({ userId, committeeParticipationId }: { userId: number, committeeParticipationId: number }) => ({
    userId_applicationPeriodCommitteeId: {
        userId,
        applicationPeriodCommitteeId: committeeParticipationId,
    },
})

export const applicationOperations = {
    readForUser: defineOperation(applicationContract.readForUser, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }) => prisma.application.findMany({
            where: {
                userId: params.userId,
                applicationPeriodId: params.periodId
            }
        })
    }),

    create: defineOperation(applicationContract.create, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data, params }) => {
            await keepParticipations(prisma, [params.committeeParticipationId])
            const committeeParticipation = await prisma.committeeParticipationInApplicationPeriod.findUniqueOrThrow({
                where: {
                    id: params.committeeParticipationId
                },
                select: {
                    applicationPeriod: {
                        select: {
                            id: true,
                            startDate: true,
                            endDate: true,
                        }
                    }
                }
            })

            assertStarted(committeeParticipation.applicationPeriod)
            assertNotOver(committeeParticipation.applicationPeriod)

            await lockApplicationsOfUsers(prisma, [params.userId])
            const usersLowestPriorityApplicationInPeriod = await prisma.application.findFirst({
                where: {
                    userId: params.userId,
                    applicationPeriodId: committeeParticipation.applicationPeriod.id
                },
                orderBy: {
                    priority: 'desc'
                },
                select: {
                    priority: true
                }
            }).then(application => application?.priority ?? 0)

            await prisma.application.create({
                data: {
                    text: data.text,
                    userId: params.userId,
                    applicationPeriodCommitteeId: params.committeeParticipationId,
                    applicationPeriodId: committeeParticipation.applicationPeriod.id,
                    priority: usersLowestPriorityApplicationInPeriod + 1,
                }
            })
        },
    }),

    update: defineOperation(applicationContract.update, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data, params }) => {
            await keepParticipations(prisma, [params.committeeParticipationId])
            const application = await prisma.application.findUniqueOrThrow({
                where: applicationWhere(params),
                select: {
                    id: true,
                    applicationPeriodCommittee: {
                        select: {
                            applicationPeriod: {
                                select: {
                                    endDate: true,
                                    startDate: true,
                                }
                            }
                        }
                    }
                }
            })
            const { applicationPeriod } = application.applicationPeriodCommittee
            assertStarted(applicationPeriod)

            if (data.text !== undefined) {
                assertNotOver(applicationPeriod)
                await prisma.application.update({
                    where: { id: application.id },
                    data: { text: data.text },
                })
            }
        },
    }),

    /**
     * Sets the priorities of the user's applications in the period, given every one of them by its
     * committee participation from first to last.
     */
    prioritize: defineOperation(applicationContract.prioritize, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data, params }) => {
            await keepParticipations(prisma, data.committeeParticipationIds)
            await lockApplicationsOfUsers(prisma, [params.userId])
            const period = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { id: params.periodId },
                select: { startDate: true, endPriorityDate: true },
            })
            assertStarted(period)
            assertPrioritiesOpen(period)

            const applications = await prisma.application.findMany({
                where: { userId: params.userId, applicationPeriodId: params.periodId },
                select: { applicationPeriodCommitteeId: true },
            })
            const setPriority = (committeeParticipationId: number, priority: number) => prisma.application.update({
                where: applicationWhere({ userId: params.userId, committeeParticipationId }),
                data: { priority },
            })
            // By way of the negatives: (userId, applicationPeriodId, priority) is unique, so no application
            // can take a priority while another still holds it.
            await applyReordering(
                data.committeeParticipationIds,
                applications.map(application => application.applicationPeriodCommitteeId),
                (committeeParticipationId, position) => setPriority(committeeParticipationId, -(position + 1)),
            )
            await Promise.all(data.committeeParticipationIds.map(
                (committeeParticipationId, position) => setPriority(committeeParticipationId, position + 1)
            ))
        },
    }),

    destroy: defineOperation(applicationContract.destroy, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            await keepParticipations(prisma, [params.committeeParticipationId])
            await lockApplicationsOfUsers(prisma, [params.userId])
            const application = await prisma.application.findUniqueOrThrow({
                where: applicationWhere(params),
                select: {
                    id: true,
                    applicationPeriodId: true,
                    applicationPeriodCommittee: {
                        select: {
                            applicationPeriod: {
                                select: {
                                    endDate: true,
                                }
                            }
                        }
                    }
                }
            })
            assertNotOver(application.applicationPeriodCommittee.applicationPeriod)
            await prisma.application.delete({ where: { id: application.id } })
            await renumberApplicationPriorities(prisma, {
                applicationPeriodId: application.applicationPeriodId,
                userIds: [params.userId],
            })
        },
    }),
} as const

/**
 * Keeps the committees in their period for the rest of the transaction, or waits for one that is leaving. It is the lock
 * Postgres takes for the foreign key of an application that is made, or is changed twice as an order does. The deletion of
 * the period and the removal of all texts in it wait for it too, so a request that changes applications in a period
 * keeps one of its committees before it reads the deadline.
 */
async function keepParticipations(tx: Prisma.TransactionClient, participationIds: number[]) {
    await tx.$queryRaw`
        SELECT id FROM "CommitteeParticipationInApplicationPeriod"
        WHERE id = ANY(${participationIds}) ORDER BY id FOR KEY SHARE
    `
}

function assertStarted({ startDate }: { startDate: Date }) {
    if (Date.now() < startDate.getTime()) {
        throw new ServiceError('BAD PARAMETERS', 'Søknadsperioden har ikke startet ennå.')
    }
}

function assertNotOver({ endDate }: { endDate: Date }) {
    if (Date.now() > endDate.getTime()) {
        throw new ServiceError('BAD PARAMETERS', 'Søknadsperioden er over.')
    }
}

function assertPrioritiesOpen({ endPriorityDate }: { endPriorityDate: Date }) {
    if (Date.now() > endPriorityDate.getTime()) {
        throw new ServiceError('BAD PARAMETERS', 'Prioriteringsfristen er ute.')
    }
}
