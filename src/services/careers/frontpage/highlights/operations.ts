import '@ow-server-only'
import { careerFrontpageHighlightContract } from './contract'
import {
    adminHighlightOrdering,
    careerFrontpageHighlightSelection,
    currentHighlightOrdering,
    currentlyHighlightableEvent,
    highlightableEvent,
    highlightableEventSelection,
    highlightableJobAdSelection,
} from './constants'
import { activeJobAdWhere, withActive } from '@/services/careers/jobAds/activity'
import { activeJobAdOrdering } from '@/services/careers/jobAds/constants'
import { eventHomePages } from '@/pageKits/events/homePages'
import { listInWords } from '@/lib/listInWords'
import { ServiceError } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import type { CareerFrontpageHighlightTargets, ExpandedCareerFrontpageHighlight } from './types'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

export const careerFrontpageHighlightOperations = {
    create: defineOperation(careerFrontpageHighlightContract.create, {
        read: false,
        operation: async ({ prisma, data }) => {
            await assertCanBeHighlighted(prisma, data)
            return prisma.careerFrontpageHighlight.create({ data })
        },
    }),
    /** The highlights to show now. Each one also ends when its event does, should the event be moved earlier. */
    readCurrent: defineOperation(careerFrontpageHighlightContract.readCurrent, {
        read: true,
        operation: async ({ prisma }, prismaWhereFilter): Promise<ExpandedCareerFrontpageHighlight[]> => {
            const now = new Date()
            const highlights = await prisma.careerFrontpageHighlight.findMany({
                where: {
                    ...prismaWhereFilter,
                    start: { lte: now },
                    end: { gte: now },
                    AND: {
                        OR: [
                            { event: currentlyHighlightableEvent(now) },
                            { jobAd: activeJobAdWhere(now) },
                        ],
                    },
                },
                orderBy: currentHighlightOrdering,
                select: careerFrontpageHighlightSelection,
            })
            return highlights.map(highlight => toExpandedHighlight(highlight, now))
        },
    }),
    readMany: defineOperation(careerFrontpageHighlightContract.readMany, {
        read: true,
        operation: async ({ prisma }): Promise<ExpandedCareerFrontpageHighlight[]> => {
            const highlights = await prisma.careerFrontpageHighlight.findMany({
                orderBy: adminHighlightOrdering,
                select: careerFrontpageHighlightSelection,
            })
            const now = new Date()
            return highlights.map(highlight => toExpandedHighlight(highlight, now))
        },
    }),
    readTargets: defineOperation(careerFrontpageHighlightContract.readTargets, {
        read: true,
        operation: async ({ prisma }): Promise<CareerFrontpageHighlightTargets> => {
            const now = new Date()
            const [events, jobAds] = await Promise.all([
                prisma.event.findMany({
                    where: currentlyHighlightableEvent(now),
                    orderBy: { eventStart: 'asc' },
                    select: highlightableEventSelection,
                }),
                prisma.jobAd.findMany({
                    where: activeJobAdWhere(now),
                    orderBy: activeJobAdOrdering,
                    select: highlightableJobAdSelection,
                }),
            ])
            return { events, jobAds }
        },
    }),
    update: defineOperation(careerFrontpageHighlightContract.update, {
        read: false,
        operation: async ({ prisma, params: { id }, data }) => {
            await assertCanBeHighlighted(prisma, data)
            return prisma.careerFrontpageHighlight.update({ where: { id }, data })
        },
    }),
    destroy: defineOperation(careerFrontpageHighlightContract.destroy, {
        read: false,
        operation: async ({ prisma, params: { id } }) => {
            await prisma.careerFrontpageHighlight.delete({ where: { id } })
        },
    }),
} as const

function toExpandedHighlight(
    highlight: Prisma.CareerFrontpageHighlightGetPayload<{ select: typeof careerFrontpageHighlightSelection }>,
    now: Date,
): ExpandedCareerFrontpageHighlight {
    return { ...highlight, jobAd: highlight.jobAd && withActive(highlight.jobAd, now) }
}

async function assertCanBeHighlighted(
    prisma: PrismaPossibleTransaction<false>,
    { eventId, jobAdId, start, end }: { eventId: number | null, jobAdId: number | null, start: Date, end: Date },
) {
    if ((eventId === null) === (jobAdId === null)) {
        throw new ServiceError('BAD PARAMETERS', 'Velg enten et arrangement eller en jobbannonse')
    }
    if (start >= end) {
        throw new ServiceError('BAD PARAMETERS', 'Fremhevingen må starte før den slutter')
    }
    if (eventId !== null) {
        const event = await prisma.event.findFirst({
            where: { id: eventId, ...highlightableEvent },
            select: { eventEnd: true },
        })
        if (!event) {
            const kinds = highlightableEvent.kind.in.map(kind => eventHomePages[kind].config.titles.current.toLowerCase())
            throw new ServiceError('BAD PARAMETERS', `Bare publiserte ${listInWords(kinds)} kan fremheves`)
        }
        if (end > event.eventEnd) {
            throw new ServiceError('BAD PARAMETERS', 'Fremhevingen kan ikke slutte etter arrangementet')
        }
    }
    if (jobAdId !== null) {
        const jobAd = await prisma.jobAd.findFirst({
            where: { id: jobAdId, ...activeJobAdWhere(new Date()) },
            select: { id: true },
        })
        if (!jobAd) {
            throw new ServiceError('BAD PARAMETERS', 'Bare aktive jobbannonser kan fremheves')
        }
    }
}
