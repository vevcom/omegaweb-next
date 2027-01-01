import '@ow-server-only'
import { applicationContract } from './contract'
import { keepParticipations } from './suboperations'
import { ServiceError } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'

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
            const participations = await keepParticipations(prisma, [params.committeeParticipationId])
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

            const priorities = await participations.lockPriorities(params.userId)
            await prisma.application.create({
                data: {
                    text: data.text,
                    userId: params.userId,
                    applicationPeriodCommitteeId: params.committeeParticipationId,
                    applicationPeriodId: committeeParticipation.applicationPeriod.id,
                    priority: await priorities.readLast(committeeParticipation.applicationPeriod.id) + 1,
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
            const participations = await keepParticipations(prisma, data.committeeParticipationIds)
            const priorities = await participations.lockPriorities(params.userId)
            const period = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { id: params.periodId },
                select: { startDate: true, endPriorityDate: true },
            })
            assertStarted(period)
            assertPrioritiesOpen(period)

            await priorities.reorder(params.periodId, data.committeeParticipationIds)
        },
    }),

    destroy: defineOperation(applicationContract.destroy, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const participations = await keepParticipations(prisma, [params.committeeParticipationId])
            const priorities = await participations.lockPriorities(params.userId)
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
            await priorities.closeRanks(application.applicationPeriodId)
        },
    }),
} as const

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
