import '@ow-server-only'
import { applicationPeriodContract } from './contract'
import { periodDatesInOrder, periodDatesMessage } from './schemas'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { renumberApplicationPriorities } from '@/services/applications/renumberPriorities'
import { videoLinkDefaultText, videoLinkUnsetUrl } from '@/services/applications/committeeParticipation/constants'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { cmsLinkOperations } from '@/cms/links/operations'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { ServiceError } from '@/services/error'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'

export const applicationPeriodOperations = {
    readAll: defineOperation(applicationPeriodContract.readAll, {
        read: true,
        operation: async ({ prisma }) => await prisma8Of(prisma).orm.public.ApplicationPeriod.all()
    }),

    read: defineOperation(applicationPeriodContract.read, {
        read: true,
        operation: async ({ prisma, params }) => {
            // committee.logoImage is null unless the committee has its own uploaded logo -
            // resolve it to the shared default here so callers never see a null logo.
            const defaultCommitteeLogo = await standardImageCollectionOperations.readStandardImage.internalCall({
                params: { standardImage: 'DEFAULT_COMMITTEE_LOGO' },
            })

            const period = await prisma8Of(prisma).orm.public.ApplicationPeriod
                .where({ name: params.name })
                .include('committeesParticipating', participations => participations
                    .include('paragraph')
                    .include('videoLink')
                    .include('committee', committee => committee
                        .include('logoImage', logoImage => logoImage.with(withProcessedFiles))))
                .firstOrThrow()

            return {
                ...period,
                committeesParticipating: period.committeesParticipating.map(row => {
                    const participation = linked('CommitteeParticipationInApplicationPeriod', row)
                    const { committee } = participation
                    return {
                        ...participation,
                        committee: { ...committee, logoImage: committee.logoImage ?? defaultCommitteeLogo },
                    }
                }),
            }
        }
    }),

    create: defineOperation(applicationPeriodContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const period = await prisma8Of(prisma).orm.public.ApplicationPeriod.select('id', 'name').create({
                name: data.name,
                startDate: data.startDate,
                endDate: data.endDate,
                endPriorityDate: data.endPriorityDate,
            })
            await createParticipations(prisma, {
                applicationPeriodId: period.id,
                committeeIds: data.participatingCommitteeIds,
            })
            return { name: period.name }
        }
    }),

    update: defineOperation(applicationPeriodContract.update, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data, params }) => {
            const { ApplicationPeriod } = prisma8Of(prisma).orm.public
            const current = await ApplicationPeriod
                .where({ name: params.name })
                .select('id', 'startDate', 'endDate', 'endPriorityDate')
                .firstOrThrow()
            if (!periodDatesInOrder({ ...current, ...data })) {
                throw new ServiceError('BAD PARAMETERS', periodDatesMessage)
            }

            const period = await orNotFound(ApplicationPeriod
                .whereUnique({ id: current.id })
                .select('id', 'name')
                .updateFirst({
                    name: data.name,
                    startDate: data.startDate,
                    endDate: data.endDate,
                    endPriorityDate: data.endPriorityDate,
                }))

            if (data.participatingCommitteeIds) {
                await setParticipatingCommittees(prisma, period.id, data.participatingCommitteeIds)
            }

            return { name: period.name }
        },
    }),

    removeAllApplicationTexts: defineOperation(applicationPeriodContract.removeAllApplicationTexts, {
        read: false,
        operation: async ({ prisma, params }) => {
            const { ApplicationPeriod, Application } = prisma8Of(prisma).orm.public
            const period = await ApplicationPeriod
                .where({ name: params.name })
                .select('id', 'endPriorityDate')
                .firstOrThrow()
            if (period.endPriorityDate.getTime() > Date.now()) {
                throw new ServiceError(
                    'DISSALLOWED', 'Du kan ikke fjerne søknadstekster før prioriteringsfristen er ute.'
                )
            }
            await Application.where({ applicationPeriodId: period.id }).updateAndCount({ text: 'SLETTET TEKST' })
        }
    }),

    destroy: defineOperation(applicationPeriodContract.destroy, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const { ApplicationPeriod } = prisma8Of(prisma).orm.public
            const period = await ApplicationPeriod
                .where({ name: params.name })
                .select('id')
                .include('committeesParticipating', participations => participations.select('paragraphId', 'videoLinkId'))
                .firstOrThrow()
            await orNotFound(ApplicationPeriod.whereUnique({ id: period.id }).select('id').deleteFirst())
            await destroyParticipationCmsParts(prisma, period.committeesParticipating)
        }
    }),

    readNumberOfApplications: defineOperation(applicationPeriodContract.readNumberOfApplications, {
        read: true,
        operation: async ({ prisma, params }) => {
            const { ApplicationPeriod, Application } = prisma8Of(prisma).orm.public
            const period = await ApplicationPeriod.where({ name: params.name }).select('id').firstOrThrow()
            const { applicationCount } = await Application
                .where({ applicationPeriodId: period.id })
                .aggregate(aggregate => ({ applicationCount: aggregate.count() }))
            return applicationCount
        }
    }),
} as const

async function setParticipatingCommittees(
    prisma: PrismaPossibleTransaction<false>,
    applicationPeriodId: number,
    committeeIds: number[],
) {
    const { CommitteeParticipationInApplicationPeriod, Application } = prisma8Of(prisma).orm.public
    const participations = await CommitteeParticipationInApplicationPeriod
        .where({ applicationPeriodId })
        .select('id', 'committeeId', 'paragraphId', 'videoLinkId')
        .all()
    const leaving = participations.filter(({ committeeId }) => !committeeIds.includes(committeeId))
    const leavingIds = leaving.map(({ id }) => id)

    // The applications to a committee that leaves the period go with it (the participation
    // cascades), which leaves gaps in the priorities of whoever applied.
    const applicants = await Application
        .where({ applicationPeriodId })
        .where(({ applicationPeriodCommitteeId }) => applicationPeriodCommitteeId.in(leavingIds))
        .select('userId')
        .distinct('userId')
        .all()
    await CommitteeParticipationInApplicationPeriod.where(({ id }) => id.in(leavingIds)).deleteAndCount()
    await destroyParticipationCmsParts(prisma, leaving)
    await createParticipations(prisma, {
        applicationPeriodId,
        committeeIds: committeeIds.filter(id => !participations.some(({ committeeId }) => committeeId === id)),
    })
    await renumberApplicationPriorities(prisma, {
        applicationPeriodId,
        userIds: applicants.map(({ userId }) => userId),
    })
}

// One at a time rather than createMany: each participation needs a paragraph and a link made
// through the CMS services first.
async function createParticipations(
    prisma: PrismaPossibleTransaction<false>,
    { applicationPeriodId, committeeIds }: { applicationPeriodId: number, committeeIds: number[] },
) {
    for (const committeeId of committeeIds) {
        const paragraph = await cmsParagraphOperations.create.internalCall({ prisma, data: {} })
        const videoLink = await cmsLinkOperations.create.internalCall({
            prisma,
            data: { text: videoLinkDefaultText, url: videoLinkUnsetUrl },
        })
        await prisma8Of(prisma).orm.public.CommitteeParticipationInApplicationPeriod.select('id').create({
            applicationPeriodId,
            committeeId,
            paragraphId: paragraph.id,
            videoLinkId: videoLink.id,
        })
    }
}

// Deleting a participation leaves its paragraph and link behind, so they go by hand.
async function destroyParticipationCmsParts(
    prisma: PrismaPossibleTransaction<false>,
    participations: { paragraphId: number, videoLinkId: number }[],
) {
    for (const { paragraphId, videoLinkId } of participations) {
        await cmsParagraphOperations.destroy.internalCall({ prisma, params: { paragraphId } })
        await cmsLinkOperations.destroy.internalCall({ prisma, params: { linkId: videoLinkId } })
    }
}
