import { below, mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { EventKind } from '@/prisma-generated-pn-types'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { readEventAccess } from '@/services/events/access'
import { eventDotRules } from '@/services/events/dotRules'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { userOperations } from '@/services/users/operations'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { DotEventReason } from '@/prisma-generated-pn-types'
import type { EventAccess } from '@/services/events/types'
import type { EventRegistrationNotAttended } from '@/services/events/registration/types'
import type { ReactNode } from 'react'

const mockSession = { loading: false, session: testSession({}) }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/events')
const mockLists = { inView: false }
const HOUR = 60 * 60 * 1000

/** Other numbers than the app's, so that what the forms start at is seen to come from the configuration. */
const suggested: Record<EventKind, Record<DotEventReason, number>> = {
    ORDINARY: { NO_SHOW: 2, LATE_DEREGISTRATION: 90, LATE_ARRIVAL: 3, BEHAVIOUR: 4 },
    COMPANY_PRESENTATION: { NO_SHOW: 5, LATE_DEREGISTRATION: 91, LATE_ARRIVAL: 6, BEHAVIOUR: 7 },
    SPEED_INTERVIEW: { NO_SHOW: 8, LATE_DEREGISTRATION: 92, LATE_ARRIVAL: 9, BEHAVIOUR: 10 },
}

// The components are imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSession.session) },
}))
jest.mock('react-intersection-observer', () => ({ useInView: () => [() => undefined, mockLists.inView] }))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
const loading = Promise.all([
    import('@/components/Event/GiveDotPopUp'),
    import('@/components/Event/GiveDotsToAbsentees'),
    import('@/components/Event/RegistrationsList'),
])
let components: Awaited<typeof loading>
let accuserId: number
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

const access: EventAccess = {
    published: true,
    canBeViewedBy: 'ALL',
    companyId: null,
    creatorId: null,
    adminVisibility: { requirements: [] },
    quotaVisibilities: [],
}

beforeAll(async () => {
    components = await loading
    const administrator = await createTestUser('administrator')
    accuserId = administrator.id
    mockSession.session = testSession({ user: administrator, permissions: ['EVENT_ADMIN'] })
})

beforeEach(() => {
    jest.replaceProperty(eventDotRules, 'suggested', suggested)
})

afterEach(async () => {
    jest.restoreAllMocks()
    mockLists.inView = false
    await page.unmount()
})

describe('giving one registered a dot', () => {
    test('starts at what the kind suggests for not showing up, and follows the reason picked', async () => {
        page = await mountedInFakeDocument(givingOne('COMPANY_PRESENTATION', true))
        expect(reasons()).toEqual(['Møtte ikke opp', 'Kom for sent', 'Oppførsel'])
        expect(dots()).toBe('5')

        await pick('Kom for sent')
        expect(dots()).toBe('6')
        await page.typeIn(dotsInput(), '20')
        expect(dots()).toBe('20')
        await pick('Møtte ikke opp')
        expect(dots()).toBe('5')
    })

    test.each(
        Object.values(EventKind)
    )('starts at the number of the configuration for each reason at an event of the kind %s', async eventKind => {
        page = await mountedInFakeDocument(givingOne(eventKind, true))
        const started: string[] = []
        for (const reason of ['Kom for sent', 'Oppførsel', 'Møtte ikke opp']) {
            await page.typeIn(dotsInput(), '20')
            await pick(reason)
            started.push(dots())
        }
        const { LATE_ARRIVAL, BEHAVIOUR, NO_SHOW } = suggested[eventKind]
        expect(started).toEqual([LATE_ARRIVAL, BEHAVIOUR, NO_SHOW].map(String))
    })

    test('offers no dot for not showing up to one who came or had no place', async () => {
        page = await mountedInFakeDocument(givingOne('COMPANY_PRESENTATION', false))
        expect(reasons()).toEqual(['Kom for sent', 'Oppførsel'])
        expect(dots()).toBe('6')
    })
})

describe('the list of registrations offers a dot for not showing up', () => {
    let list: Awaited<ReturnType<typeof eventWithRegistrants>>

    beforeAll(async () => {
        list = await eventWithRegistrants()
    })

    test('to no one before the event has started', async () => {
        expect(await offeredTo({ eventHasStarted: false, notAttended: null })).toEqual([])
    })

    test('once it has, to those with a place who are not marked as having come', async () => {
        expect(await offeredTo({ eventHasStarted: true, notAttended: null })).toEqual(['Absent', 'Dotted'])
    })

    test('once it is over, to those of them with no dot for it', async () => {
        const notAttended = await eventRegistrationOperations.readNotAttended.internalCall({
            params: { eventId: list.event.id },
        })
        expect(await offeredTo({ eventHasStarted: true, notAttended })).toEqual(['Absent'])
    })

    /** The last names of the registered, in the order of the list, whose form offers it. All four have a form. */
    async function offeredTo(known: { eventHasStarted: boolean, notAttended: EventRegistrationNotAttended[] | null }) {
        const [, , { default: RegistrationsList }] = components
        page = await mountedInFakeDocument(<RegistrationsList
            event={list.event}
            access={list.access}
            canReadDetailed
            userId={accuserId}
            openDeregistrations={0}
            slotBoards={{}}
            {...known}
        />)
        mockLists.inView = true
        await tick('detailedView')
        const rows = await rowsWithForm(4)
        return rows.filter(row => optionsOf(row).includes('Møtte ikke opp')).map(row => (
            ['Absent', 'Came', 'Dotted', 'Waiting'].find(name => textOf(row).includes(name))
        ))
    }
})

test('giving those who did not show up dots starts at what the kind suggests, with why', async () => {
    const [, { default: GiveDotsToAbsentees }] = components
    const absentee: EventRegistrationNotAttended = {
        id: 1,
        user: { id: 7, username: 'kari', firstname: 'Kari', lastname: 'Nordmann' },
    }
    const givingAll = (eventKind: EventKind) => <GiveDotsToAbsentees
        key={eventKind}
        eventId={1}
        eventKind={eventKind}
        access={access}
        accuserId={accuserId}
        notAttended={[absentee]}
    />

    page = await mountedInFakeDocument(givingAll('ORDINARY'))
    expect(dots()).toBe('2')
    expect(propsOf(inputOf('reason')).value).toBe('Møtte ikke opp')
    for (const kind of ['COMPANY_PRESENTATION', 'SPEED_INTERVIEW'] as const) {
        await page.render(givingAll(kind))
        expect(dots()).toBe(String(suggested[kind].NO_SHOW))
    }
})

async function createTestUser(username: string) {
    return await userOperations.create.internalCall({
        data: {
            email: `dots-for-event-${username.toLowerCase()}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: username,
            username: `dots-for-event-${username.toLowerCase()}`,
            emailVerified: new Date().toISOString(),
        },
    })
}

/** An event with three places, held by one who stays away, one who came and one with a dot, and one who waits. */
async function eventWithRegistrants() {
    const { id: eventId } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Dots in the list',
            location: 'Omegakjelleren',
            eventStart: new Date(Date.now() + HOUR),
            eventEnd: new Date(Date.now() + 2 * HOUR),
            canBeViewedBy: 'ALL',
            takesRegistration: true,
            places: 3,
            registrationStart: new Date(Date.now() - HOUR),
            registrationEnd: new Date(Date.now() + HOUR),
            waitingList: true,
            tagIds: [],
            visibilityAdminRequirements: [{ conditions: [] }],
        },
    })
    const ids: Record<string, number> = {}
    for (const name of ['Absent', 'Came', 'Dotted', 'Waiting']) {
        const { id: userId } = await createTestUser(name)
        await eventRegistrationOperations.create.internalCall({ params: { eventId, userId } })
        ids[name] = userId
    }
    await prisma.event.update({ where: { id: eventId }, data: { eventStart: new Date(Date.now() - HOUR) } })
    await eventRegistrationOperations.registerAttendance.internalCall({
        params: { eventId, userId: ids.Came, registeredById: accuserId },
    })
    await eventRegistrationOperations.createDot.internalCall({
        params: { eventId, accuserId, userId: ids.Dotted },
        data: { value: 1, reason: '', eventReason: 'NO_SHOW' },
    })
    return {
        event: await eventOperations.read.internalCall({ params: { id: eventId } }),
        access: await readEventAccess.internalCall({ prisma, params: { id: eventId } }),
    }
}

/** The rows of the lists that have a form for giving a dot, once there are so many, as they are read by an action. */
async function rowsWithForm(count: number) {
    const deadline = Date.now() + 4000
    while (Date.now() < deadline) {
        const rows = page.all('TR').filter(row => below(row).some(node => node.nodeName === 'SELECT'))
        if (rows.length === count) return rows
        await act(() => new Promise(resolve => setTimeout(resolve, 20)))
    }
    throw new Error(`There were never ${count} rows with a form.`)
}

function tick(name: string) {
    const { onChange } = propsOf(inputOf(name))
    if (typeof onChange !== 'function') throw new Error(`The box "${name}" hears no tick.`)
    return act(() => Promise.resolve(Reflect.apply(onChange, undefined, [{ target: { checked: true } }])))
}

function givingOne(eventKind: EventKind, absent: boolean) {
    const [{ default: GiveDotPopUp }] = components
    return <GiveDotPopUp
        eventId={1}
        eventKind={eventKind}
        access={access}
        accuserId={accuserId}
        userId={7}
        registrantName="Kari Nordmann"
        absent={absent}
        popUpKey="giveDot"
    />
}

function inputOf(name: string) {
    const input = page.all('INPUT').find(node => propsOf(node).name === name)
    if (!input) throw new Error(`No input "${name}".`)
    return input
}

function dotsInput() {
    return inputOf('value')
}

function dots() {
    return String(propsOf(dotsInput()).value)
}

function reasons() {
    return optionsOf(page.all('SELECT')[0])
}

function optionsOf(node: Parameters<typeof below>[0]) {
    return below(node).filter(({ nodeName }) => nodeName === 'OPTION').map(textOf)
}

function pick(reason: string) {
    return page.typeIn(page.all('SELECT')[0], String(reasons().indexOf(reason)))
}
