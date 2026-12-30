import { changeEventSetup, createAdministrators } from 'tests/eventSetup'
import { below, mountedInFakeDocument, propsOf, textOf, until } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { userOperations } from '@/services/users/operations'
import { afterEach, beforeAll, beforeEach, expect, jest, test } from '@jest/globals'
import type * as RegistrationActions from '@/capabilities/events/registration/actions'
import type { AnySession } from '@/auth/session/Session'
import type { EventAccess, EventFiltered } from '@/services/events/types'

type ReadPage = typeof RegistrationActions.readDetailedEventRegistrationsPageAction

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

// The session, the router and the domain are read from providers a page has, the end of a list is always in view, and
// the lists are read here. The component is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => ({ loading: false, session: mockSession }) }))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('react-intersection-observer', () => ({ useInView: () => [() => undefined, true] }))
jest.mock('../../src/app/_capabilities/events/registration/actions', () => ({
    ...jest.requireActual<typeof RegistrationActions>('../../src/app/_capabilities/events/registration/actions'),
    readDetailedEventRegistrationsPageAction: mockReadPage,
}))
const loading = import('@/components/Event/RegistrationsList')

let administrator: AnySession
let plain: EventFiltered
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

// One guest has the only place, and the next waits.
beforeAll(async () => {
    const user = await userOperations.create.internalCall({
        data: {
            email: 'registration-columns@omega.ntnu.no',
            firstname: 'Test',
            lastname: 'Testesen',
            username: 'registration-columns',
            emailVerified: new Date().toISOString(),
        },
    })
    administrator = testSession({ user, permissions: ['EVENT_ADMIN'] })
    const { id: eventId } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Middag',
            eventStart: new Date(Date.now() + 48 * HOUR),
            eventEnd: new Date(Date.now() + 50 * HOUR),
            takesRegistration: true,
            places: 1,
            waitingList: true,
            registrationStart: new Date(Date.now() - HOUR),
            registrationEnd: new Date(Date.now() + 24 * HOUR),
            visibilityAdminRequirements: await createAdministrators('registration-columns'),
        },
    })
    await changeEventSetup(eventId, ([variant]) => {
        variant.name = 'Med vin'
        variant.quotas[0].name = 'Alle'
    })
    for (const [name, note] of [['Kari', 'Vegetar'], ['Ola', 'Kommer sent']]) {
        await eventRegistrationOperations.createGuest.internalCall({ params: { eventId }, data: { name, note } })
    }
    plain = await eventOperations.read.internalCall({ params: { id: eventId } })
    mockReadPage.mockImplementation(async ({ params }) => ({
        success: true,
        data: await eventRegistrationOperations.readPageDetailed.internalCall({ params }),
    }))
})

beforeEach(() => {
    mockSession = administrator
})

afterEach(async () => {
    await page.unmount()
})

test('an event of one variant with one quota has the columns every event has', async () => {
    const [registered, waiting] = await tablesOf(plain)

    expect(registered.rows).toEqual([{
        Flytt: '',
        Navn: 'Kari',
        'E-post': '',
        Mobil: '',
        Allergier: 'Ukjent',
        Notat: 'Vegetar',
        Møtt: expect.stringContaining('Kari'),
        Prikk: '',
        Slett: 'Slett påmeldingen til Kari',
    }])
    expect(waiting.rows).toMatchObject([{ Navn: 'Ola', Notat: 'Kommer sent', Slett: 'Slett påmeldingen til Ola' }])
    expect([registered, waiting].map(table => [table.heads.length, table.span])).toEqual([[9, 9], [9, 9]])
})

test('variants, quotas, slots and payment each have a column, but for slots on the waiting list', async () => {
    const [registered, waiting] = await tablesOf(withEverything())

    expect(registered.heads).toEqual([
        'Flytt', 'Variant', 'Kvote', 'Tidsluke', 'Navn', 'E-post', 'Mobil', 'Allergier', 'Notat', 'Betalt', 'Møtt',
        'Prikk', 'Slett',
    ])
    expect(registered.rows).toMatchObject([{
        Variant: 'Med vin',
        Kvote: 'Alle',
        Tidsluke: '',
        Navn: 'Kari',
        Notat: 'Vegetar',
        Betalt: expect.stringContaining('Kari'),
    }])
    expect(waiting.heads).toEqual(registered.heads.filter(head => head !== 'Tidsluke'))
    expect(waiting.rows).toMatchObject([{ Variant: 'Med vin', Kvote: '', Navn: 'Ola', Notat: 'Kommer sent' }])
    expect([registered.span, waiting.span]).toEqual([13, 12])
})

test('one who may not take attendance or give dots has neither column, and the end of the list spans the rest', async () => {
    mockSession = testSession({})
    const [registered] = await tablesOf(withEverything())

    expect(registered.heads).toEqual([
        'Flytt', 'Variant', 'Kvote', 'Tidsluke', 'Navn', 'E-post', 'Mobil', 'Allergier', 'Notat', 'Betalt', 'Slett',
    ])
    expect(registered.rows).toMatchObject([{ Notat: 'Vegetar', Slett: 'Slett påmeldingen til Kari' }])
    expect(registered.span).toBeGreaterThanOrEqual(registered.heads.length)
})

/** The event with a second variant, which is slotted and has two quotas, and with payment. */
function withEverything(): EventFiltered {
    const [variant] = plain.variants
    const [quota] = variant.quotas
    return {
        ...plain,
        takesPayment: true,
        variants: [variant, {
            ...variant,
            id: variant.id + 1,
            registrationType: 'SLOTTED',
            quotas: [quota, { ...quota, id: quota.id + 1 }],
        }],
    }
}

/** The detailed tables, of those registered and those waiting: what each row has under each head, and what the end spans. */
async function tablesOf(event: EventFiltered) {
    const { default: RegistrationsList } = await loading
    page = await mountedInFakeDocument(<RegistrationsList
        event={event}
        access={access}
        canReadDetailed
        userId={1}
        eventHasStarted
        notAttended={null}
        openDeregistrations={0}
        slotBoards={{}}
    />)
    const detailed = page.all('INPUT').find(input => propsOf(input).name === 'detailedView')
    if (!detailed) throw new Error('No switch of the detailed list.')
    await page.tick(detailed, true)
    await until(() => page.text().includes('Vegetar') && page.text().includes('Kommer sent'))

    return page.all('TABLE').map(table => {
        const inTable = (tag: string) => below(table).filter(node => node.nodeName === tag)
        const heads = inTable('TH').map(textOf)
        const end = inTable('TD').find(cell => propsOf(cell).colSpan !== undefined)
        const rows = inTable('TR')
            .map(row => (row.children ?? []).filter(cell => cell.nodeName === 'TD' && cell !== end).map(saidIn))
            .filter(cells => cells.length > 0)
        rows.forEach(cells => expect(cells).toHaveLength(heads.length))
        return {
            heads,
            rows: rows.map(cells => Object.fromEntries(cells.map((cell, index) => [heads[index], cell]))),
            span: end && propsOf(end).colSpan,
        }
    })
}

/** The text of a cell, or the name of the icon button that is all it holds. */
function saidIn(cell: Parameters<typeof textOf>[0]) {
    const names = below(cell).map(node => propsOf(node)['aria-label']).filter(name => typeof name === 'string')
    return textOf(cell) || names.join()
}
