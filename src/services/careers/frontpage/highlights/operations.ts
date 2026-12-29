import '@ow-server-only'
import { careerFrontpageHighlightContract } from './contract'
import { careerEventKinds } from '@/app/(careers)/eventKinds'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { withLogo } from '@/services/careers/companies/withLogo'
import { bestSponsorThenNewest } from '@/services/careers/jobAds/constants'
import { seenBy } from '@/services/events/seenBy'
import { withLinkedImage } from '@/cms/images/withLinkedImage'
import { eventHomePages } from '@/pageKits/events/homePages'
import { ServiceError } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import { and, or } from '@prisma/orm-postgres/orm-client'
import type { CareerFrontpageHighlightTargets, ExpandedCareerFrontpageHighlight } from './types'
import type { FieldsOf } from '@/prisma/types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

export const careerFrontpageHighlightOperations = {
    create: defineOperation(careerFrontpageHighlightContract.create, {
        read: false,
        operation: async ({ prisma, data }) => {
            await assertCanBeHighlighted(prisma, data)
            return prisma8Of(prisma).orm.public.CareerFrontpageHighlight.create(data)
        },
    }),
    /** The highlights to show now. Each one also ends when its event does, should the event be moved earlier. */
    readCurrent: defineOperation(careerFrontpageHighlightContract.readCurrent, {
        read: true,
        operation: async ({ prisma }, viewer): Promise<ExpandedCareerFrontpageHighlight[]> => {
            const now = new Date()
            const highlights = await highlightsWithTarget(prisma)
                .where(({ start }) => start.lte(now))
                .where(({ end }) => end.gte(now))
                .where(({ event, jobAd }) => or(event.some(currentlyHighlightable(now)), jobAd.some({ active: true })))
                .with(current => viewer && current.where(({ event, jobAdId }) => or(
                    event.some(seenBy(viewer.seesEventsAs)),
                    ...(viewer.seesJobAds ? [jobAdId.isNotNull()] : []),
                )))
                .orderBy([
                    // Without an event it is null, which comes last, so the job ads follow the events.
                    ({ event }) => event.eventStart.asc(),
                    ({ start }) => start.asc(),
                    ({ id }) => id.asc(),
                ])
                .all()
            return highlights.map(highlight => linked('CareerFrontpageHighlight', highlight))
        },
    }),
    readMany: defineOperation(careerFrontpageHighlightContract.readMany, {
        read: true,
        operation: async ({ prisma }): Promise<ExpandedCareerFrontpageHighlight[]> => {
            const highlights = await highlightsWithTarget(prisma)
                .orderBy([({ end }) => end.desc(), ({ id }) => id.desc()])
                .all()
            return highlights.map(highlight => linked('CareerFrontpageHighlight', highlight))
        },
    }),
    readTargets: defineOperation(careerFrontpageHighlightContract.readTargets, {
        read: true,
        operation: async ({ prisma }): Promise<CareerFrontpageHighlightTargets> => {
            const { Event, JobAd } = prisma8Of(prisma).orm.public
            const [events, jobAds] = await Promise.all([
                Event
                    .select('id', 'kind', 'name', 'eventStart')
                    .where(currentlyHighlightable(new Date()))
                    .orderBy(({ eventStart }) => eventStart.asc())
                    .all(),
                JobAd
                    .select('id', 'articleName')
                    .include('company', company => company.select('name'))
                    .where({ active: true })
                    .orderBy(bestSponsorThenNewest)
                    .all(),
            ])
            return { events, jobAds: jobAds.map(jobAd => linked('JobAd', jobAd)) }
        },
    }),
    update: defineOperation(careerFrontpageHighlightContract.update, {
        read: false,
        operation: async ({ prisma, params: { id }, data }) => {
            await assertCanBeHighlighted(prisma, data)
            return orNotFound(
                prisma8Of(prisma).orm.public.CareerFrontpageHighlight.whereUnique({ id }).updateFirst(data)
            )
        },
    }),
    destroy: defineOperation(careerFrontpageHighlightContract.destroy, {
        read: false,
        operation: async ({ prisma, params: { id } }) => {
            await orNotFound(
                prisma8Of(prisma).orm.public.CareerFrontpageHighlight.whereUnique({ id }).select('id').deleteFirst()
            )
        },
    }),
} as const

/** The highlights with what is shown of their event or job ad. */
function highlightsWithTarget(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.CareerFrontpageHighlight
        .select('id', 'start', 'end')
        .include('event', event => event
            .select('id', 'kind', 'name', 'eventStart', 'eventEnd', 'published')
            .include('coverImage', coverImage => coverImage.with(withLinkedImage).select('id')))
        .include('jobAd', jobAd => jobAd
            .select('id', 'articleName', 'active')
            .include('company', company => company.with(withLogo).select('name')))
}

/** What may be highlighted at all: a published event of one of the career site's kinds. */
function isHighlightable({ published, kind }: FieldsOf<'Event'>) {
    return and(published.eq(true), kind.in(careerEventKinds))
}

/** The front page further requires the event not to have ended. `isHighlightShowable` says the same of a read highlight. */
function currentlyHighlightable(now: Date) {
    return (event: FieldsOf<'Event'>) => and(isHighlightable(event), event.eventEnd.gte(now))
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
        const event = await prisma8Of(prisma).orm.public.Event
            .select('eventEnd')
            .where({ id: eventId })
            .where(isHighlightable)
            .first()
        if (!event) {
            const kinds = careerEventKinds.map(kind => eventHomePages[kind].titles.current.toLowerCase())
            throw new ServiceError('BAD PARAMETERS', `Bare publiserte ${kinds.join(' og ')} kan fremheves`)
        }
        if (end > event.eventEnd) {
            throw new ServiceError('BAD PARAMETERS', 'Fremhevingen kan ikke slutte etter arrangementet')
        }
    }
    if (jobAdId !== null) {
        const jobAd = await prisma8Of(prisma).orm.public.JobAd.select('id').where({ id: jobAdId, active: true }).first()
        if (!jobAd) {
            throw new ServiceError('BAD PARAMETERS', 'Bare aktive jobbannonser kan fremheves')
        }
    }
}
