import '@ow-server-only'
import { applicationContract } from './contract'
import { renumberApplicationPriorities } from './renumberPriorities'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { ServiceError } from '@/services/error'
import { applyUniqueReordering } from '@/lib/reordering'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'

export const applicationOperations = {
    readForUser: defineOperation(applicationContract.readForUser, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }) => await prisma8Of(prisma).orm.public.Application
            .where({ userId: params.userId, applicationPeriodId: params.periodId })
            .all()
    }),

    create: defineOperation(applicationContract.create, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, data, params }) => {
            const { CommitteeParticipationInApplicationPeriod, Application } = prisma8Of(prisma).orm.public
            const { applicationPeriod } = linked(
                'CommitteeParticipationInApplicationPeriod',
                await CommitteeParticipationInApplicationPeriod
                    .whereUnique({ id: params.committeeParticipationId })
                    .select('id')
                    .include('applicationPeriod', period => period.select('id', 'startDate', 'endDate'))
                    .firstOrThrow(),
            )

            if (Date.now() < applicationPeriod.startDate.getTime()) {
                throw new ServiceError(
                    'BAD PARAMETERS', 'Søknadsperioden har ikke startet ennå.'
                )
            } else if (Date.now() > applicationPeriod.endDate.getTime()) {
                throw new ServiceError(
                    'BAD PARAMETERS', 'Søknadsperioden er over.'
                )
            }

            const { lowestPriority } = await Application
                .where({ userId: params.userId, applicationPeriodId: applicationPeriod.id })
                .aggregate(aggregate => ({ lowestPriority: aggregate.max('priority') }))

            await Application.create({
                text: data.text,
                userId: params.userId,
                applicationPeriodCommitteeId: params.committeeParticipationId,
                applicationPeriodId: applicationPeriod.id,
                priority: (lowestPriority ?? 0) + 1,
            })
        },
    }),

    update: defineOperation(applicationContract.update, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data, params }) => {
            const { id, applicationPeriod: { startDate, endDate } } = await readWithPeriod(prisma, params)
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
                await orNotFound(
                    prisma8Of(prisma).orm.public.Application.whereUnique({ id }).updateFirst({ text: data.text })
                )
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
            const { ApplicationPeriod, Application } = prisma8Of(prisma).orm.public
            const period = await ApplicationPeriod
                .whereUnique({ id: params.periodId })
                .select('startDate', 'endPriorityDate')
                .firstOrThrow()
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

            const applications = await Application
                .where({ userId: params.userId, applicationPeriodId: params.periodId })
                .select('id', 'applicationPeriodCommitteeId')
                .all()
            const idByParticipation = new Map(applications.map(application => (
                [application.applicationPeriodCommitteeId, application.id]
            )))
            // One that is not the user's gets an id no application has, which the reordering refuses.
            const applicationIds = data.committeeParticipationIds.map(
                participationId => idByParticipation.get(participationId) ?? 0
            )
            await applyUniqueReordering(applicationIds, applications.map(({ id }) => id), (id, priority) => (
                orNotFound(Application.whereUnique({ id }).select('id').updateFirst({ priority }))
            ))
        },
    }),

    destroy: defineOperation(applicationContract.destroy, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const { id, applicationPeriod } = await readWithPeriod(prisma, params)
            if (Date.now() > applicationPeriod.endDate.getTime()) {
                throw new ServiceError(
                    'BAD PARAMETERS', 'Søknadsperioden er over.'
                )
            }
            await orNotFound(prisma8Of(prisma).orm.public.Application.whereUnique({ id }).select('id').deleteFirst())
            await renumberApplicationPriorities(prisma, {
                applicationPeriodId: applicationPeriod.id,
                userIds: [params.userId],
            })
        },
    }),
} as const

async function readWithPeriod(
    prisma: PrismaPossibleTransaction<false>,
    { userId, committeeParticipationId }: { userId: number, committeeParticipationId: number },
) {
    const application = await prisma8Of(prisma).orm.public.Application
        .where({ userId, applicationPeriodCommitteeId: committeeParticipationId })
        .select('id')
        .include('applicationPeriodCommittee', participation => participation
            .select('id')
            .include('applicationPeriod', period => period.select('id', 'startDate', 'endDate')))
        .firstOrThrow()
    const { id, applicationPeriodCommittee: { applicationPeriod } } = linked('Application', application)
    return { id, applicationPeriod }
}
