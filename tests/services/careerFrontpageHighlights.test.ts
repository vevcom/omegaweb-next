import { Session } from '@/auth/session/Session'
import { ServiceError, Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { careerFrontpageHighlightOperations } from '@/services/careers/frontpage/highlights/operations'
import { isHighlightShowable } from '@/services/careers/frontpage/highlights/constants'
import { eventOperations } from '@/services/events/operations'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { testSession, activeMembersOf } from 'tests/utils'
import { afterEach, beforeAll, describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { EventKind } from '@/prisma-generated-pn-types'

const HOUR = 60 * 60 * 1000

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * HOUR)

const admin = testSession({
    memberships: [],
    permissions: ['CAREER_FRONTPAGE_HIGHLIGHT_ADMIN'],
    user: null,
})
const jobAdReader = testSession({ memberships: [], permissions: ['JOBAD_USE'], user: null })

let companyId: number
let adminGroupId: number

async function createEvent({ kind = 'COMPANY_PRESENTATION', published = true, startsIn = 10, endsIn = 12 }: {
    kind?: EventKind, published?: boolean, startsIn?: number, endsIn?: number,
} = {}) {
    const event = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind,
            name: 'Bedpress hos Vevcom',
            location: 'Lophtet',
            eventStart: hoursFromNow(startsIn),
            eventEnd: hoursFromNow(endsIn),
            canBeViewedBy: 'ALL',
            takesRegistration: false,
            waitingList: false,
            visibilityAdminRequirements: [{ conditions: [activeMembersOf(adminGroupId)] }],
        },
    })
    if (published) {
        await eventOperations.setPublished.internalCall({ params: { id: event.id }, data: { published: true } })
    }
    return event
}

async function createJobAd() {
    return await jobAdOperations.create.internalCall({
        data: {
            articleName: 'Kakebaker',
            companyId,
            description: 'Vevcom søker en kakebaker',
            type: 'PART_TIME',
            applicationDeadline: hoursFromNow(100),
            deadlineKind: 'DATE',
        },
    })
}

async function createExpiredJobAd() {
    const { id } = await createJobAd()
    return await prisma.jobAd.update({ where: { id }, data: { applicationDeadline: hoursFromNow(-48) } })
}

const createHighlight = (
    target: { eventId: number } | { jobAdId: number },
    { start = hoursFromNow(-1), end = hoursFromNow(1) }: { start?: Date, end?: Date } = {},
) => careerFrontpageHighlightOperations.create({
    data: { eventId: null, jobAdId: null, ...target, start, end },
    session: admin,
})

const readCurrentIds = async (session: AnySession = Session.empty()) => (
    await careerFrontpageHighlightOperations.readCurrent({ session })
).map(highlight => highlight.id)

beforeAll(async () => {
    const company = await prisma.company.create({
        data: { name: 'Vevcom Highlight AS', description: 'Bakeri' },
    })
    companyId = company.id
    adminGroupId = (await prisma.group.findFirstOrThrow()).id
})

afterEach(async () => {
    await prisma.careerFrontpageHighlight.deleteMany()
})

describe('career frontpage highlights', () => {
    test('only an administrator of them may create one', async () => {
        const event = await createEvent()
        await expect(careerFrontpageHighlightOperations.create({
            data: { eventId: event.id, jobAdId: null, start: hoursFromNow(-1), end: hoursFromNow(1) },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })

    test('must not end after the event does', async () => {
        const event = await createEvent({ endsIn: 12 })
        await expect(createHighlight({ eventId: event.id }, { end: hoursFromNow(13) }))
            .rejects.toThrow(new ServiceError('BAD PARAMETERS', 'Fremhevingen kan ikke slutte etter arrangementet'))
        await expect(createHighlight({ eventId: event.id }, { end: hoursFromNow(11) })).resolves.toBeDefined()
    })

    test('update is held to the same rule', async () => {
        const event = await createEvent({ endsIn: 12 })
        const highlight = await createHighlight({ eventId: event.id })
        await expect(careerFrontpageHighlightOperations.update({
            params: { id: highlight.id },
            data: { eventId: event.id, jobAdId: null, start: hoursFromNow(-1), end: hoursFromNow(13) },
            session: admin,
        })).rejects.toThrow(new ServiceError('BAD PARAMETERS', 'Fremhevingen kan ikke slutte etter arrangementet'))
    })

    test('must start before it ends', async () => {
        const event = await createEvent()
        const start = hoursFromNow(1)
        await expect(createHighlight({ eventId: event.id }, { start, end: start })).rejects.toMatchObject({
            errorCode: 'BAD DATA',
            parseError: { error: { issues: [{ path: ['end'], message: 'Fremhevingen må starte før den slutter' }] } },
        })
    })

    test('is of exactly one of an event and a job ad', async () => {
        const event = await createEvent()
        const jobAd = await createJobAd()
        const period = { start: hoursFromNow(-1), end: hoursFromNow(1) }
        const message = 'Velg enten et arrangement eller en jobbannonse'
        await expect(careerFrontpageHighlightOperations.create({
            data: { eventId: null, jobAdId: null, ...period },
            session: admin,
        })).rejects.toThrow(new ServiceError('BAD PARAMETERS', message))
        await expect(careerFrontpageHighlightOperations.create({
            data: { eventId: event.id, jobAdId: jobAd.id, ...period },
            session: admin,
        })).rejects.toThrow(new ServiceError('BAD PARAMETERS', message))
    })

    test('only published events of the career site\'s kinds can be highlighted', async () => {
        const message = 'Bare publiserte bedriftspresentasjoner og speedintervjuer kan fremheves'
        const ordinary = await createEvent({ kind: 'ORDINARY' })
        const draft = await createEvent({ published: false })
        await expect(createHighlight({ eventId: ordinary.id }))
            .rejects.toThrow(new ServiceError('BAD PARAMETERS', message))
        await expect(createHighlight({ eventId: draft.id }))
            .rejects.toThrow(new ServiceError('BAD PARAMETERS', message))

        const speedInterview = await createEvent({ kind: 'SPEED_INTERVIEW' })
        const highlight = await createHighlight({ eventId: speedInterview.id })
        expect(await readCurrentIds()).toEqual([highlight.id])
    })

    test('only active job ads can be highlighted', async () => {
        const message = 'Bare aktive jobbannonser kan fremheves'
        const archived = await createJobAd()
        await prisma.jobAd.update({ where: { id: archived.id }, data: { archived: true } })
        const expired = await createExpiredJobAd()
        await expect(createHighlight({ jobAdId: archived.id }))
            .rejects.toThrow(new ServiceError('BAD PARAMETERS', message))
        await expect(createHighlight({ jobAdId: expired.id }))
            .rejects.toThrow(new ServiceError('BAD PARAMETERS', message))
    })

    test('reads only those whose period covers now', async () => {
        const event = await createEvent()
        const current = await createHighlight({ eventId: event.id })
        await createHighlight({ eventId: event.id }, { start: hoursFromNow(1), end: hoursFromNow(2) })
        await createHighlight({ eventId: event.id }, { start: hoursFromNow(-2), end: hoursFromNow(-1) })
        expect(await readCurrentIds()).toEqual([current.id])
    })

    test('stops showing when the event is moved earlier or unpublished', async () => {
        const moved = await createEvent()
        await createHighlight({ eventId: moved.id })
        await prisma.event.update({
            where: { id: moved.id },
            data: { eventStart: hoursFromNow(-3), eventEnd: hoursFromNow(-2) },
        })

        const unpublished = await createEvent()
        await createHighlight({ eventId: unpublished.id })
        await prisma.event.update({ where: { id: unpublished.id }, data: { published: false } })

        expect(await readCurrentIds()).toEqual([])
    })

    test('hides events the reader may not see', async () => {
        const restricted = await createEvent()
        const highlight = await createHighlight({ eventId: restricted.id })
        await prisma.event.update({ where: { id: restricted.id }, data: { canBeViewedBy: 'CAN_REGISTER' } })
        expect(await readCurrentIds()).toEqual([])

        const eventAdministrator = testSession({
            memberships: [{ groupId: adminGroupId, order: 1, active: true, admin: false }],
            permissions: [],
            user: null,
        })
        expect(await readCurrentIds(eventAdministrator)).toEqual([highlight.id])
    })

    test('hides job ads from readers without JOBAD_USE', async () => {
        const jobAd = await createJobAd()
        const highlight = await createHighlight({ jobAdId: jobAd.id })
        expect(await readCurrentIds()).toEqual([])
        expect(await readCurrentIds(jobAdReader)).toEqual([highlight.id])
    })

    test('stops showing a job ad that is no longer active', async () => {
        const jobAd = await createJobAd()
        await createHighlight({ jobAdId: jobAd.id })
        await prisma.jobAd.update({ where: { id: jobAd.id }, data: { archived: true } })
        expect(await readCurrentIds(jobAdReader)).toEqual([])
    })

    test('orders events by when they start, then job ads', async () => {
        const jobAd = await createJobAd()
        const later = await createEvent({ startsIn: 20, endsIn: 22 })
        const sooner = await createEvent({ startsIn: 10, endsIn: 12 })
        const jobAdHighlight = await createHighlight({ jobAdId: jobAd.id })
        const laterHighlight = await createHighlight({ eventId: later.id })
        const soonerHighlight = await createHighlight({ eventId: sooner.id })
        expect(await readCurrentIds(jobAdReader)).toEqual([soonerHighlight.id, laterHighlight.id, jobAdHighlight.id])
    })

    test('administrators can see, update and destroy expired ones', async () => {
        const event = await createEvent()
        const highlight = await createHighlight({ eventId: event.id }, {
            start: hoursFromNow(-2),
            end: hoursFromNow(-1),
        })
        const [read] = await careerFrontpageHighlightOperations.readMany({ session: admin })
        expect(read.id).toBe(highlight.id)

        const end = hoursFromNow(1)
        await careerFrontpageHighlightOperations.update({
            params: { id: highlight.id },
            data: { eventId: event.id, jobAdId: null, start: highlight.start, end },
            session: admin,
        })
        expect(await readCurrentIds()).toEqual([highlight.id])

        await careerFrontpageHighlightOperations.destroy({ params: { id: highlight.id }, session: admin })
        expect(await prisma.careerFrontpageHighlight.count()).toBe(0)
    })

    test('tells administrators which ones the front page hides', async () => {
        const shown = await createEvent()
        await createHighlight({ eventId: shown.id })
        const unpublished = await createEvent()
        await createHighlight({ eventId: unpublished.id })
        await prisma.event.update({ where: { id: unpublished.id }, data: { published: false } })
        const moved = await createEvent()
        await createHighlight({ eventId: moved.id })
        await prisma.event.update({
            where: { id: moved.id },
            data: { eventStart: hoursFromNow(-3), eventEnd: hoursFromNow(-2) },
        })
        const jobAd = await createJobAd()
        await createHighlight({ jobAdId: jobAd.id })
        const inactiveJobAd = await createJobAd()
        await createHighlight({ jobAdId: inactiveJobAd.id })
        await prisma.jobAd.update({ where: { id: inactiveJobAd.id }, data: { applicationDeadline: hoursFromNow(-48) } })
        // A highlight of an ordinary event can only be made past the operations.
        const ordinary = await createEvent({ kind: 'ORDINARY' })
        await prisma.careerFrontpageHighlight.create({
            data: { eventId: ordinary.id, start: hoursFromNow(-1), end: hoursFromNow(1) },
        })

        const now = new Date()
        const highlights = await careerFrontpageHighlightOperations.readMany({ session: admin })
        const showable = highlights
            .filter(highlight => isHighlightShowable(highlight, now))
            .map(highlight => highlight.event?.id ?? highlight.jobAd?.id)
        expect(showable).toHaveLength(2)
        expect(showable).toContain(shown.id)
        expect(showable).toContain(jobAd.id)
        expect(await readCurrentIds(jobAdReader)).toHaveLength(2)
    })

    test('offers the admin only what can be highlighted', async () => {
        const offered = await createEvent()
        const draft = await createEvent({ published: false })
        const speedInterview = await createEvent({ kind: 'SPEED_INTERVIEW' })
        const ordinary = await createEvent({ kind: 'ORDINARY' })
        const jobAd = await createJobAd()
        const expired = await createExpiredJobAd()
        const { events, jobAds } = await careerFrontpageHighlightOperations.readTargets({ session: admin })
        const eventIds = events.map(event => event.id)
        expect(eventIds).toContain(offered.id)
        expect(eventIds).toContain(speedInterview.id)
        expect(eventIds).not.toContain(draft.id)
        expect(eventIds).not.toContain(ordinary.id)
        const jobAdIds = jobAds.map(ad => ad.id)
        expect(jobAdIds).toContain(jobAd.id)
        expect(jobAdIds).not.toContain(expired.id)
    })

    test('goes with the event or job ad it highlights', async () => {
        const jobAd = await createJobAd()
        await createHighlight({ jobAdId: jobAd.id })
        await jobAdOperations.destroy.internalCall({ params: { id: jobAd.id } })
        expect(await prisma.careerFrontpageHighlight.count()).toBe(0)
    })
})
