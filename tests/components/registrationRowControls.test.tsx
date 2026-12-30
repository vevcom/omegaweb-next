import { changeEventSetup, createAdministrators } from 'tests/eventSetup'
import { below, mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import PopUpProvider from '@/contexts/PopUp'
import { DomainContext } from '@/lib/sites/context'
import { eventOperations } from '@/services/events/operations'
import { REGISTRATION_READER_TYPE } from '@/services/events/registration/constants'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { userOperations } from '@/services/users/operations'
import { afterAll, beforeAll, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type * as RegistrationActions from '@/capabilities/events/registration/actions'
import type { AnySession } from '@/auth/session/Session'
import type { EventAccess } from '@/services/events/types'

type Node = Parameters<typeof textOf>[0]
type ReadPage = typeof RegistrationActions.readDetailedEventRegistrationsPageAction

// The end of a list is always in view.
Object.assign(globalThis, {
    IntersectionObserver: class {
        constructor(private readonly tell: (entries: unknown[]) => void) {}
        observe(target: unknown) {
            this.tell([{ target, isIntersecting: true, intersectionRatio: 1 }])
        }
        unobserve() {}
        disconnect() {}
    },
})

const HOUR = 60 * 60 * 1000
const access: EventAccess = {
    published: true,
    canBeViewedBy: 'ALL',
    adminVisibility: { requirements: [] },
    creatorId: null,
    quotaVisibilities: [],
    companyId: null,
}
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/events')
let mockSession: AnySession
const mockReadPage = jest.fn<(...input: Parameters<ReadPage>) => ReturnType<ReadPage>>()

// The session, the router and the domain are read from providers a page has, and the lists are read here. The component
// is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => ({ loading: false, session: mockSession }) }))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../src/app/_capabilities/events/registration/actions', () => ({
    ...jest.requireActual<typeof RegistrationActions>('../../src/app/_capabilities/events/registration/actions'),
    readDetailedEventRegistrationsPageAction: mockReadPage,
}))
const loading = import('@/components/Event/RegistrationsList')
const loadingSlotForm = import('@/components/Event/MoveToSlotForm')

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    const { default: RegistrationsList } = await loading
    const eventId = await eventWithTwoQuotasOfOne()
    await eventRegistrationOperations.createGuest.internalCall({
        params: { eventId },
        data: { name: 'Gjest Gjestesen', note: '' },
    })
    const kari = await registered(eventId, 'Kari')
    await registered(eventId, 'Ola')
    const event = await eventOperations.read.internalCall({ params: { id: eventId } })
    const registrations = await rowsOf(eventId, REGISTRATION_READER_TYPE.REGISTRATIONS)
    const waiting = await rowsOf(eventId, REGISTRATION_READER_TYPE.WAITING_LIST)
    mockReadPage.mockImplementation(({ params }) => Promise.resolve({
        success: true,
        data: params.paging.details.type === REGISTRATION_READER_TYPE.WAITING_LIST ? waiting : registrations,
    }))

    mockSession = testSession({ user: kari, permissions: ['EVENT_ADMIN'] })
    page = await mountedInFakeDocument(<PopUpProvider>
        <RegistrationsList
            event={event}
            access={access}
            canReadDetailed
            userId={kari.id}
            eventHasStarted
            notAttended={null}
            openDeregistrations={0}
            slotBoards={{}}
        />
    </PopUpProvider>)
    await showDetailed()
})

afterAll(() => page.unmount())

test('the controls of a row say whom they are for', () => {
    expect(controlsNaming('Gjest Gjestesen')).toEqual([
        'Ny kvote for Gjest Gjestesen',
        'Flytt Gjest Gjestesen til kvoten',
        'Møtt, Gjest Gjestesen',
        'Slett påmeldingen til Gjest Gjestesen',
    ])
    expect(controlsNaming('Kari Nordmann')).toEqual([
        'Ny kvote for Kari Nordmann',
        'Flytt Kari Nordmann til kvoten',
        'Møtt, Kari Nordmann',
        'Gi prikk til Kari Nordmann',
        'Slett påmeldingen til Kari Nordmann',
    ])
    expect(controlsNaming('Ola Nordmann')).toEqual([
        'Flytt Ola Nordmann opp på ventelisten',
        'Flytt Ola Nordmann ned på ventelisten',
        'Ny kvote for Ola Nordmann',
        'Flytt Ola Nordmann til kvoten',
        'Møtt, Ola Nordmann',
        'Gi prikk til Ola Nordmann',
        'Slett påmeldingen til Ola Nordmann',
    ])
})

test('the pop-up that gives a dot says to whom', async () => {
    await page.press('Gi prikk til Ola Nordmann')

    expect(page.all('H2').map(textOf)).toEqual(['Gi prikk til Ola Nordmann'])
})

test('the button that moves someone to another slot says whom', async () => {
    const { default: MoveToSlotForm } = await loadingSlotForm
    const start = new Date('2027-01-20T16:00:00+01:00')
    const slot = { id: 1, start, end: new Date(start.getTime() + HOUR), holder: null }
    await page.render(<MoveToSlotForm registrationId={1} slots={[slot]} registrantName="Kari Nordmann" access={access} />)

    expect(page.all('BUTTON').map(heardIn)).toEqual(['Flytt Kari Nordmann til tidsluken'])
})

async function eventWithTwoQuotasOfOne() {
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Kvotefest',
            eventStart: new Date(Date.now() + 48 * HOUR),
            eventEnd: new Date(Date.now() + 50 * HOUR),
            takesRegistration: true,
            places: 1,
            waitingList: true,
            registrationStart: new Date(Date.now() - HOUR),
            registrationEnd: new Date(Date.now() + 24 * HOUR),
            visibilityAdminRequirements: await createAdministrators('row-controls'),
        },
    })
    await changeEventSetup(id, ([variant]) => {
        variant.quotas.push({ ...variant.quotas[0], id: undefined, name: 'Andre' })
    })
    return id
}

async function registered(eventId: number, firstname: string) {
    const username = `row-controls-${firstname.toLowerCase()}`
    const user = await userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname,
            lastname: 'Nordmann',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
    await eventRegistrationOperations.createAsAdmin.internalCall({ params: { eventId }, data: { userId: user.id } })
    return user
}

function rowsOf(eventId: number, type: REGISTRATION_READER_TYPE) {
    return eventRegistrationOperations.readPageDetailed.internalCall({
        params: { paging: { page: { page: 0, pageSize: 50, cursor: null }, details: { eventId, type } } },
    })
}

async function showDetailed() {
    const toggle = page.all('INPUT').find(input => propsOf(input).name === 'detailedView')
    const { onChange } = toggle ? propsOf(toggle) : {}
    if (typeof onChange !== 'function') throw new Error('No switch of the detailed list.')
    await act(() => Promise.resolve(void Reflect.apply(onChange, undefined, [{ target: { checked: true } }])))
}

/** What a screen reader calls the controls that say the name, in order. */
function controlsNaming(name: string) {
    const [table, waiting] = page.all('TABLE')
    return [...below(table), ...below(waiting)]
        .filter(node => node.nodeName === 'BUTTON' || node.nodeName === 'SELECT')
        .map(control => heardIn(labelOf(control) ?? control))
        .filter(heard => heard.includes(name))
}

function labelOf(control: Node) {
    const { id } = propsOf(control)
    return id === undefined ? undefined : page.all('LABEL').find(label => propsOf(label).htmlFor === id)
}

function heardIn(node: Node): string {
    const { 'aria-hidden': hidden, 'aria-label': label } = propsOf(node)
    if (hidden === true || hidden === 'true') return ''
    if (typeof label === 'string') return label
    return node.nodeValue ?? (node.children ?? []).map(heardIn).join('')
}
