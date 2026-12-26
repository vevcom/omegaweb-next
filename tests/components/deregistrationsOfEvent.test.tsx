import { createAdministrators } from 'tests/eventSetup'
import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { runCapability } from '@/auth/authorizer/capabilities'
import { Session } from '@/auth/session/Session'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { DomainContext } from '@/lib/sites/context'
import { eventLinks } from '@/pageKits/events/links'
import { eventOperations } from '@/services/events/operations'
import { userOperations } from '@/services/users/operations'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import type * as DeregistrationActions from '@/capabilities/events/deregistration/actions'
import type EventAdminComponent from '@/components/Event/EventAdmin'
import type RegistrationsListComponent from '@/components/Event/RegistrationsList'
import type { PropTypes as SetupPropTypes } from '@/components/Event/EventSetupForm'
import type { OpenDeregistration } from '@/services/events/deregistration/types'
import type { EventDetailed } from '@/services/events/types'
import type { UserFiltered } from '@/services/users/types'

const mockSession = { loading: false, session: testSession({ permissions: ['EVENT_ADMIN'] }) }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/events')

// The session, the router and the domain are read from providers a page has. The components are imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSession.session) },
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const mockDeny = jest.fn((...sent: unknown[]) => Promise.resolve({ success: true, data: undefined, sent }))
jest.mock('../../src/app/_capabilities/events/deregistration/actions', () => ({
    ...jest.requireActual<typeof DeregistrationActions>('../../src/app/_capabilities/events/deregistration/actions'),
    denyEventDeregistrationWithMessageAction: mockDeny,
}))
// The lists are never scrolled into view, so they read no page.
jest.mock('react-intersection-observer', () => ({ useInView: () => [() => undefined, false] }))
const loading = Promise.all([
    import('@/components/Event/EventAdmin'),
    import('@/components/Event/RegistrationsList'),
    import('./setupFormFixtures'),
])

const request: OpenDeregistration = {
    id: 1,
    name: 'Test Testesen',
    reason: null,
    requestedAt: new Date(),
    suggestedDots: 0,
    eventName: 'Julebord',
    variantName: null,
    slot: null,
    takesPayment: false,
    paid: false,
    manuallyPaid: false,
}

let EventAdmin: typeof EventAdminComponent
let RegistrationsList: typeof RegistrationsListComponent
let administrator: UserFiltered
let setup: SetupPropTypes
let event: EventDetailed
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    const [admin, list, fixtures] = await loading
    EventAdmin = admin.default
    RegistrationsList = list.default
    administrator = await userOperations.create.internalCall({
        data: {
            email: 'deregistrations-of-event@omega.ntnu.no',
            firstname: 'Test',
            lastname: 'Testesen',
            username: 'deregistrations-of-event',
            emailVerified: new Date().toISOString(),
        },
    })
    mockSession.session = testSession({ user: administrator, permissions: ['EVENT_ADMIN'] })
    const eventStart = new Date(Date.now() + 48 * 60 * 60 * 1000)
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Julebord',
            location: 'Lophtet',
            eventStart,
            eventEnd: new Date(eventStart.getTime() + 60 * 60 * 1000),
            visibilityAdminRequirements: await createAdministrators('deregistrations-of-event'),
        },
    })
    setup = await fixtures.setupOf(id)
    event = await eventOperations.read.internalCall({ params: { id } })
})

afterEach(async () => {
    await page.unmount()
})

describe('the tab of those who ask to be deregistered', () => {
    test('is there on a binding event, and once it no longer binds while someone waits for an answer', async () => {
        page = await mountedInFakeDocument(administration(true, []))
        expect(tabOfRequests()).toEqual({ label: 'Avmelding', dots: [] })

        await page.render(administration(false, [request]))
        expect(tabOfRequests()?.label).toBe('Avmelding (1)')

        await page.render(administration(false, []))
        expect(tabOfRequests()).toBeNull()
    })

    test('counts them and is marked while there are any', async () => {
        page = await mountedInFakeDocument(administration(true, [request, { ...request, id: 2 }]))
        expect(tabOfRequests()).toEqual({ label: 'Avmelding (2)', dots: ['Noen venter på svar'] })
    })

    test('says what each was told of dots, and has as many chosen to be given', async () => {
        page = await mountedInFakeDocument(administration(true, [
            { ...request, suggestedDots: 3 },
            { ...request, id: 2 },
            { ...request, id: 3, suggestedDots: null },
        ]))
        await page.press('Avmelding (3)')

        const said = page.all('P').map(textOf).filter(text => text.includes('prikker'))
        expect(said).toEqual([
            'Fikk vite at avmeldingen trolig gir 3 prikker.',
            'Fikk vite at avmeldingen trolig gir ingen prikker.',
            'Det er ikke lagret hva brukeren fikk vite om prikker, så det er ikke noe forslag.',
        ])
        expect(page.all('SELECT').map(select => propsOf(select).value)).toEqual(['3', '0', '0'])
    })

    test('shows the mail of each answer, which follows the dots chosen until it is changed', async () => {
        page = await mountedInFakeDocument(administration(true, [{ ...request, suggestedDots: 3, paid: true }]))
        await page.press('Avmelding (1)')

        expect(mailShown('E-post når dere avslår')).toBe(
            'Arrangørene har avslått at du meldes av Julebord. Du har fortsatt plassen din.'
        )
        const approved = (dots: string) => `Arrangørene har godtatt at du meldes av Julebord. Du får ${dots} for `
            + 'avmeldingen. Det du betalte, er tilbake på kontoen din på nettsiden.'
        expect(mailShown('E-post når dere godtar')).toBe(approved('3 prikker'))
        await page.typeIn(page.all('SELECT')[0], '1')
        expect(mailShown('E-post når dere godtar')).toBe(approved('1 prikk'))
        expect(page.text()).not.toContain('Registrert på nettsiden')
        expect(page.text()).not.toContain('Rett teksten')

        await page.typeIn(mailField('E-post når dere godtar'), 'God bedring!')
        await page.typeIn(page.all('SELECT')[0], '0')
        expect(mailShown('E-post når dere godtar')).toBe('God bedring!')
        expect(page.text()).toContain('Registrert på nettsiden: Du er meldt av Julebord, og får ingen prikker.')
        expect(page.text()).toContain('Rett teksten om den sier noe annet.')
    })

    test('sends no text while it is unchanged, the one written, and null for no mail', async () => {
        const denied = async (change: () => Promise<unknown>) => {
            mockDeny.mockClear()
            page = await mountedInFakeDocument(administration(true, [request]))
            await page.press('Avmelding (1)')
            await change()
            await page.press('Avslå')
            const sent = mockDeny.mock.calls.map(([, data]) => data)
            await page.unmount()
            return sent
        }
        const write = (text: string) => page.typeIn(mailField('E-post når dere avslår'), text)

        expect(await denied(() => Promise.resolve())).toEqual([{ data: { message: undefined } }])
        expect(await denied(() => write('Vi trenger deg.'))).toEqual([{ data: { message: { text: 'Vi trenger deg.' } } }])
        expect(await denied(async () => {
            const standard = String(mailShown('E-post når dere avslår'))
            await write('Vi trenger deg.')
            await write(standard)
        })).toEqual([{ data: { message: undefined } }])
        expect(await denied(() => write('  '))).toEqual([])
        expect(await denied(() => tickNoMail(true))).toEqual([{ data: { message: null } }])
        expect(await denied(async () => {
            await tickNoMail(true)
            await tickNoMail(false)
        })).toEqual([{ data: { message: undefined } }])
    })

    test('keeps what was written while no mail is chosen, and says what the user is then told', async () => {
        page = await mountedInFakeDocument(administration(true, [request]))
        await page.press('Avmelding (1)')
        const approval = 'Brukeren får da ingen beskjed om at dere har godtatt.'
        const denial = 'Brukeren ser da svaret bare på siden til arrangementet.'
        const saidOf = (hints: string[]) => hints.filter(hint => page.text().includes(hint))
        await page.typeIn(mailField('E-post når dere avslår'), 'Vi trenger deg.')
        expect(saidOf([approval, denial])).toEqual([])

        await tickNoMail(true)
        expect(saidOf([approval, denial])).toEqual([denial])
        expect(page.text()).not.toContain('E-post når dere avslår')
        await tickNoMail(false)
        expect(saidOf([approval, denial])).toEqual([])
        expect(mailShown('E-post når dere avslår')).toBe('Vi trenger deg.')

        await page.typeIn(mailField('E-post når dere avslår'), ' ')
        await tickNoMail(true)
        await tickNoMail(false)
        expect(mailShown('E-post når dere avslår')).toContain('Arrangørene har avslått')

        await tickNoMail(true, 0)
        expect(saidOf([approval, denial])).toEqual([approval])
    })

    test('is not there for one who may not answer them', async () => {
        page = await mountedInFakeDocument(administration(true, null))
        expect(tabOfRequests()).toBeNull()
    })
})

test('the list of registrations says above it how many ask, when any do', async () => {
    page = await mountedInFakeDocument(registrations(2))
    expect(page.text()).toContain('2 ber om å bli meldt av.')

    await page.render(registrations(0))
    expect(page.text()).not.toContain('ber om å bli meldt av')
})

function administration(bindingRegistration: boolean, requests: OpenDeregistration[] | null) {
    // Nothing else of the administration is of these tests.
    const refused = runCapability(Session.empty(), {
        capability: eventCapabilities.destroy,
        authorizerData: setup.access,
    }).toJsObject()
    return <EventAdmin
        {...setup}
        event={{ ...event, bindingRegistration }}
        eventHref={eventLinks(omegaEventPages).event(event)}
        allowed={{
            saveSetup: refused,
            setPublished: refused,
            destroy: refused,
            registerAsAdmin: refused,
            registerGuest: refused,
            createNotification: refused,
        }}
        statistics={null}
        seatingBoard={null}
        deregistrations={requests && { requests, decidedById: administrator.id }}
        publishProblems={[]}
        slotsOfVariants={{}}
    />
}

function registrations(openDeregistrations: number) {
    return <RegistrationsList
        event={event}
        access={setup.access}
        canReadDetailed={false}
        userId={1}
        eventHasStarted={false}
        notAttended={null}
        openDeregistrations={openDeregistrations}
        slotBoards={{}}
    />
}

function mailField(label: string) {
    const { htmlFor } = propsOf(page.labelled('LABEL', label))
    const field = page.all('TEXTAREA').find(node => propsOf(node).id === htmlFor)
    if (!field) throw new Error(`No text of "${label}".`)
    return field
}

function mailShown(label: string) {
    return propsOf(mailField(label)).value
}

/** Ticks "Ikke send e-post", of the approval at 0 and of the denial, which stands last, when left out. */
function tickNoMail(checked: boolean, at = -1) {
    const box = page.all('INPUT').filter(node => propsOf(node).type === 'checkbox').at(at)
    if (!box) throw new Error('No box for sending no mail.')
    return page.tick(box, checked)
}

function tabOfRequests() {
    const tab = page.all('BUTTON').find(button => propsOf(button).id === 'tab-deregistrations')
    if (!tab) return null
    const dots = page.all('SPAN').filter(span => span.parentNode === tab).map(span => propsOf(span)['aria-label'])
    return { label: textOf(tab), dots }
}
