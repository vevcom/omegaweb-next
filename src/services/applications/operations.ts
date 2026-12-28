import '@ow-server-only'
import { applicationContract, applicationInternalContract } from './contract'
import { renumberApplicationPriorities } from './renumberPriorities'
import { ServiceError } from '@/services/error'
import { applyReordering } from '@/lib/reordering'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'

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
        operation: async ({ prisma, data, params }) => {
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

            if (Date.now() < committeeParticipation.applicationPeriod.startDate.getTime()) {
                throw new ServiceError(
                    'BAD PARAMETERS', 'Søknadsperioden har ikke startet ennå.'
                )
            } else if (Date.now() > committeeParticipation.applicationPeriod.endDate.getTime()) {
                throw new ServiceError(
                    'BAD PARAMETERS', 'Søknadsperioden er over.'
                )
            }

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
            const { startDate, endDate } = application.applicationPeriodCommittee.applicationPeriod
            if (Date.now() < startDate.getTime()) {
                throw new ServiceError(
                    'BAD PARAMETERS', 'Søknadsperioden har ikke startet ennå.'
                )
            }

            if (data.text !== undefined) {
                if (Date.now() > endDate.getTime()) {
                    throw new ServiceError(
                        'BAD PARAMETERS', 'Søknadsperioden er over.'
                    )
                }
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
            const period = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { id: params.periodId },
                select: { startDate: true, endPriorityDate: true },
            })
            if (Date.now() < period.startDate.getTime()) {
                throw new ServiceError(
                    'BAD PARAMETERS', 'Søknadsperioden har ikke startet ennå.'
                )
            }
            if (Date.now() > period.endPriorityDate.getTime()) {
                throw new ServiceError(
                    'BAD PARAMETERS', 'Prioriteringsfristen er ute.'
                )
            }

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
            if (Date.now() > application.applicationPeriodCommittee.applicationPeriod.endDate.getTime()) {
                throw new ServiceError(
                    'BAD PARAMETERS', 'Søknadsperioden er over.'
                )
            }
            await prisma.application.delete({ where: { id: application.id } })
            await renumberApplicationPriorities(prisma, {
                applicationPeriodId: application.applicationPeriodId,
                userIds: [params.userId],
            })
        },
    }),

    internal: {
        forgetUser: defineSubOperation(applicationInternalContract.forgetUser, {
            read: false,
            operation: async ({ prisma, params }) => {
                await prisma.application.deleteMany({ where: { userId: params.userId } })
            },
        }),
    },
} as const
