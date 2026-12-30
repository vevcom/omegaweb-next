import '@ow-server-only'
import { applicationPeriodContract } from './contract'
import { periodDatesInOrder, periodDatesMessage } from './schemas'
import { committeesParticipatingIncluder } from './constants'
import { lockApplicationsOfUsers, renumberApplicationPriorities } from '@/services/applications/renumberPriorities'
import { videoLinkDefaultText, videoLinkUnsetUrl } from '@/services/applications/committeeParticipation/constants'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { cmsLinkOperations } from '@/cms/links/operations'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { ServiceError } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import type { Prisma } from '@/prisma-generated-pn-types'

// One at a time rather than createMany: each participation needs a paragraph and a link made
// through the CMS services first.
async function createParticipations(
    tx: Prisma.TransactionClient,
    { applicationPeriodId, committeeIds }: { applicationPeriodId: number, committeeIds: number[] },
) {
    const pensioned = await tx.committee.count({ where: { id: { in: committeeIds }, group: { pensioned: true } } })
    if (pensioned > 0) {
        throw new ServiceError('BAD PARAMETERS', 'En pensjonert komité kan ikke legges til i en søknadsperiode.')
    }

    await committeeIds.reduce(async (previous, committeeId) => {
        await previous
        const paragraph = await cmsParagraphOperations.create.internalCall({
            prisma: tx,
            data: {},
        })
        const videoLink = await cmsLinkOperations.create.internalCall({
            prisma: tx,
            data: { text: videoLinkDefaultText, url: videoLinkUnsetUrl },
        })
        await tx.committeeParticipationInApplicationPeriod.create({
            data: {
                applicationPeriodId,
                committeeId,
                paragraphId: paragraph.id,
                videoLinkId: videoLink.id,
            },
        })
    }, Promise.resolve())
}

// Deleting a participation leaves its paragraph and link behind, so they go by hand.
async function destroyParticipationCmsParts(
    tx: Prisma.TransactionClient,
    participations: { paragraphId: number, videoLinkId: number }[],
) {
    await participations.reduce(async (previous, participation) => {
        await previous
        await cmsParagraphOperations.destroy.internalCall({
            prisma: tx,
            params: { paragraphId: participation.paragraphId },
        })
        await cmsLinkOperations.destroy.internalCall({
            prisma: tx,
            params: { linkId: participation.videoLinkId },
        })
    }, Promise.resolve())
}

export const applicationPeriodOperations = {
    readAll: defineOperation(applicationPeriodContract.readAll, {
        read: true,
        operation: async ({ prisma }) => prisma.applicationPeriod.findMany()
    }),

    read: defineOperation(applicationPeriodContract.read, {
        read: true,
        operation: async ({ prisma, params }) => {
            // committee.logoImage is null unless the committee has its own uploaded logo -
            // resolve it to the shared default here so callers never see a null logo.
            const defaultCommitteeLogo = await standardImageCollectionOperations.readStandardImage.internalCall({
                params: { standardImage: 'DEFAULT_COMMITTEE_LOGO' },
            })

            const period = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { name: params.name },
                include: committeesParticipatingIncluder,
            })

            return {
                ...period,
                committeesParticipating: period.committeesParticipating.map(participation => ({
                    ...participation,
                    committee: {
                        ...participation.committee,
                        logoImage: participation.committee.logoImage ?? defaultCommitteeLogo
                    }
                }))
            }
        }
    }),

    create: defineOperation(applicationPeriodContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const period = await prisma.applicationPeriod.create({
                data: {
                    name: data.name,
                    startDate: data.startDate,
                    endDate: data.endDate,
                    endPriorityDate: data.endPriorityDate,
                },
                select: { id: true, name: true },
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
            const { id } = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { name: params.name },
                select: { id: true },
            })
            await lockPeriod(prisma, id)
            // Read once the period is locked, since the change it may have waited for can have moved a date.
            const currentDates = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { id },
                select: { startDate: true, endDate: true, endPriorityDate: true },
            })
            if (!periodDatesInOrder({ ...currentDates, ...data })) {
                throw new ServiceError('BAD PARAMETERS', periodDatesMessage)
            }

            const period = await prisma.applicationPeriod.update({
                where: { id },
                data: {
                    name: data.name,
                    startDate: data.startDate,
                    endDate: data.endDate,
                    endPriorityDate: data.endPriorityDate,
                },
                select: { id: true, name: true },
            })

            const participatingCommitteeIds = data.participatingCommitteeIds
            if (participatingCommitteeIds) {
                const participations = await prisma.committeeParticipationInApplicationPeriod.findMany({
                    where: { applicationPeriodId: period.id },
                    select: { id: true, committeeId: true, paragraphId: true, videoLinkId: true },
                })
                const leaving = participations.filter(
                    participation => !participatingCommitteeIds.includes(participation.committeeId)
                )
                const leavingIds = leaving.map(participation => participation.id)
                await closeToApplications(prisma, leavingIds)

                // The applications to a committee that leaves the period go with it (the
                // participation cascades), which leaves gaps in the priorities of whoever applied.
                const applicants = await prisma.application.findMany({
                    where: {
                        applicationPeriodId: period.id,
                        applicationPeriodCommitteeId: { in: leavingIds },
                    },
                    select: { userId: true },
                    distinct: ['userId'],
                })
                const applicantIds = applicants.map(applicant => applicant.userId)
                await lockApplicationsOfUsers(prisma, applicantIds)
                await prisma.committeeParticipationInApplicationPeriod.deleteMany({
                    where: { id: { in: leavingIds } }
                })
                await destroyParticipationCmsParts(prisma, leaving)
                await createParticipations(prisma, {
                    applicationPeriodId: period.id,
                    committeeIds: participatingCommitteeIds.filter(committeeId =>
                        !participations.some(participation => participation.committeeId === committeeId)
                    ),
                })
                await renumberApplicationPriorities(prisma, {
                    applicationPeriodId: period.id,
                    userIds: applicantIds,
                })
            }

            return { name: period.name }
        },
    }),

    removeAllApplicationTexts: defineOperation(applicationPeriodContract.removeAllApplicationTexts, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const { id } = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { name: params.name },
                select: { id: true },
            })
            await closePeriodToApplications(prisma, id)
            // Read once the period is locked, since the change it may have waited for can have opened the period again.
            const { endPriorityDate } = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { id },
                select: { endPriorityDate: true },
            })
            if (endPriorityDate.getTime() > Date.now()) {
                throw new ServiceError(
                    'DISSALLOWED', 'Du kan ikke fjerne søknadstekster før prioriteringsfristen er ute.'
                )
            }
            await prisma.application.updateMany({
                where: {
                    applicationPeriodId: id
                },
                data: {
                    text: 'SLETTET TEKST',
                }
            })
        }
    }),

    destroy: defineOperation(applicationPeriodContract.destroy, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const period = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { name: params.name },
                select: { id: true },
            })
            const participations = await closePeriodToApplications(prisma, period.id)
            await prisma.applicationPeriod.delete({ where: { id: period.id } })
            await destroyParticipationCmsParts(prisma, participations)
        }
    }),

    /** The committees that take part in the period, each with the number of applications to it. */
    readApplicationCounts: defineOperation(applicationPeriodContract.readApplicationCounts, {
        read: true,
        operation: async ({ prisma, params }) => {
            const { committeesParticipating } = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { name: params.name },
                select: {
                    committeesParticipating: {
                        select: {
                            committee: { select: { id: true, name: true } },
                            _count: { select: { applications: true } },
                        },
                        orderBy: { committee: { position: 'asc' } },
                    },
                },
            })
            return committeesParticipating.map(({ committee, _count }) => ({
                committeeId: committee.id,
                name: committee.name,
                applicationCount: _count.applications,
            }))
        },
    }),

    readNumberOfApplications: defineOperation(applicationPeriodContract.readNumberOfApplications, {
        read: true,
        operation: async ({ prisma, params }) => {
            const period = await prisma.applicationPeriod.findUniqueOrThrow({
                where: { name: params.name },
                select: {
                    id: true
                },
            })
            return await prisma.application.count({
                where: {
                    applicationPeriodId: period.id
                },
            })
        }
    }),
} as const

/** Keeps the period, and which committees take part in it, as they are: whatever changes either takes this first. */
async function lockPeriod(tx: Prisma.TransactionClient, periodId: number) {
    await tx.$queryRaw`SELECT id FROM "ApplicationPeriod" WHERE id = ${periodId} FOR UPDATE`
}

/**
 * Waits for the applications being made, edited, ordered and deleted in the period, holds back the next of these, and
 * gives the participations of its committees.
 */
async function closePeriodToApplications(tx: Prisma.TransactionClient, periodId: number) {
    await lockPeriod(tx, periodId)
    const participations = await tx.committeeParticipationInApplicationPeriod.findMany({
        where: { applicationPeriodId: periodId },
        select: { id: true, paragraphId: true, videoLinkId: true },
    })
    await closeToApplications(tx, participations.map(participation => participation.id))
    return participations
}

/** Waits for the applications being made to the participations, and holds new ones back, so whoever applied is known. */
async function closeToApplications(tx: Prisma.TransactionClient, participationIds: number[]) {
    await tx.$queryRaw`
        SELECT id FROM "CommitteeParticipationInApplicationPeriod" WHERE id = ANY(${participationIds}) ORDER BY id FOR UPDATE
    `
}
