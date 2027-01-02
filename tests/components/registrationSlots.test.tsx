import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { createTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { speedInterviewPages } from '@/app/(careers)/career/speed-interviews/config'
import PopUpProvider from '@/contexts/PopUp'
import { DomainContext } from '@/lib/sites/context'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { ComponentProps } from 'react'
import type * as DeregistrationActions from '@/capabilities/events/deregistration/actions'
import type * as RegistrationActions from '@/capabilities/events/registration/actions'
import type * as UserActions from '@/capabilities/users/actions'
import type { AnySession } from '@/auth/session/Session'
import type RegistrationUIComponent from '@/components/Event/RegistrationUI'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

let mockSession: AnySession
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/career')

const mockRegister = jest.fn((...input: unknown[]) => Promise.resolve({ success: input.length > 0, data: undefined }))

const mockSwitch = jest.fn((...input: unknown[]) => Promise.resolve({ success: input.length > 0, data: undefined }))

const mockUpdateProfile = jest.fn((...input: unknown[]) => (
    Promise.resolve({ success: input.length > 0, data: undefined })
))

const mockRequestDeregistration = jest.fn((...input: unknown[]) => (
    Promise.resolve({ success: input.length > 0, data: undefined })
))

// The session, the router and the domain are read from providers a page has, and a registration, a switch, a changed
// profile and a request to be deregistered are answered here. The component is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => ({ loading: false, session: mockSession }) }))
jest.mock('next-auth/react', () => ({ useSession: () => ({ data: mockSession, status: 'authenticated' }) }))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => mockDomain,
}))
jest.mock('../../src/app/_capabilities/events/registration/actions', () => ({
    ...jest.requireActual<typeof RegistrationActions>('../../src/app/_capabilities/events/registration/actions'),
    createEventRegistrationAction: mockRegister,
    moveEventRegistrationToSlotAction: mockSwitch,
}))
jest.mock('../../src/app/_capabilities/users/actions', () => ({
    ...jest.requireActual<typeof UserActions>('../../src/app/_capabilities/users/actions'),
    updateUserProfileAction: mockUpdateProfile,
}))
jest.mock('../../src/app/_capabilities/events/deregistration/actions', () => ({
    ...jest.requireActual<typeof DeregistrationActions>('../../src/app/_capabilities/events/deregistration/actions'),
    requestEventDeregistrationAction: mockRequestDeregistration,
}))
const loading = import('@/components/Event/RegistrationUI')
let RegistrationUI: typeof RegistrationUIComponent

const HOUR = 60 * 60 * 1000
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR)
const open = { registrationStart: inHours(-2), registrationEnd: inHours(2) }
const notOpen = { registrationStart: inHours(1), registrationEnd: inHours(2) }
const closed = { registrationStart: inHours(-2), registrationEnd: inHours(-1) }
const mayRegister = { placeAvailable: true, seatRefusal: null, phoneNumberMissing: false }
const slotAt = (minutes: number, id: number, free = true) => {
    const start = new Date(Date.parse('2027-01-20T16:00:00+01:00') + minutes * 60 * 1000)
    return { id, free, start, end: new Date(start.getTime() + 10 * 60 * 1000) }
}

const speedInterview: Props['event'] = {
    id: 1,
    kind: 'SPEED_INTERVIEW',
    name: 'Intervju',
    waitingList: true,
    bindingRegistration: false,
    companyId: null,
    eventStart: inHours(24),
}

let user: UserFiltered
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    RegistrationUI = (await loading).default
    user = await createTestUser('registration-slots', { email: 'slots@omega.ntnu.no' })
})

afterEach(async () => {
    await page.unmount()
})

describe('the slots of a variant', () => {
    test('are picked by a user while registration is open, and not once it has closed', async () => {
        await show(open)
        expect(slotsHeldBack()).toEqual([])
        await page.press('16:15–16:25, ledig')
        expect(slotsPicked()).toEqual(['16:15–16:25, ledig'])

        await page.render(registration(closed))
        expect(slotsHeldBack()).toEqual(['16:00–16:10, opptatt', '16:15–16:25, ledig', '16:30–16:40, ledig'])
    })

    test('hold registering back until one is picked, which is then registered in', async () => {
        await show(open)
        expect(buttonsHeldBack()).toEqual(['Velg en tidsluke'])

        await page.press('16:15–16:25, ledig')
        await page.press('Meld meg på')
        expect(mockRegister.mock.lastCall?.[0]).toMatchObject({ params: { slotId: 2 } })
    })

    test('are picked by an administrator also once it has closed, until they are registered', async () => {
        await show(closed, {}, ['EVENT_ADMIN'])
        await page.press('16:15–16:25, ledig')
        expect(slotsPicked()).toEqual(['16:15–16:25, ledig'])

        await page.render(registration(closed, { registration: registrationIn(1) }))
        expect(slotsHeldBack()).toEqual(['16:00–16:10, din tidsluke', '16:15–16:25, ledig', '16:30–16:40, ledig'])
    })

    test('are no longer picked once switched to, so one who then leaves has picked none', async () => {
        await show(open, { registration: registrationIn(1) })
        await page.press('16:15–16:25, ledig')
        await page.press('Bytt til 16:15–16:25')
        expect(mockSwitch).toHaveBeenCalledWith({ params: { registrationId: 1 } }, { data: { slotId: 2 } })

        await page.render(registration(open))
        expect(slotsPicked()).toEqual([])
        expect(page.text()).toContain('Velg en tidsluke')
    })

    test('stay picked when picked while a switch to another is under way', async () => {
        let answer = () => undefined
        mockSwitch.mockReturnValueOnce(new Promise(resolve => {
            answer = () => void resolve({ success: true, data: undefined })
        }))
        await show(open, { registration: registrationIn(1) })
        await page.press('16:15–16:25, ledig')
        await page.press('Bytt til 16:15–16:25')
        await page.press('16:30–16:40, ledig')
        await act(() => Promise.resolve(answer()))

        expect(slotsPicked()).toEqual(['16:30–16:40, ledig'])
    })
})

describe('that the company sees who holds a slot', () => {
    const told = 'Bedriften ser navn, e-post, klassetrinn og studieprogram for dem som har en tidsluke, og hvilken de har.'

    test('is told before one registers for its speed interview, and after', async () => {
        await show(open, { event: { ...speedInterview, companyId: 1 } })
        expect(page.text()).toContain(told)

        await page.render(registration(open, {
            event: { ...speedInterview, companyId: 1 },
            registration: registrationIn(1),
        }))
        expect(page.text()).toContain(told)
    })

    test.each<[string, Partial<Props>]>([
        ['an event without a company', { event: speedInterview }],
        ['a kind that does not show it', { event: { ...speedInterview, kind: 'COMPANY_PRESENTATION', companyId: 1 } }],
        ['a variant without slots', { event: { ...speedInterview, companyId: 1 }, slots: null }],
    ])('is not told of %s', async (_name, props) => {
        await show(open, props)
        expect(page.text()).toMatch(/Velg en tidsluke|Meld meg på/)
        expect(page.text()).not.toContain('Bedriften ser')
    })
})

describe('a binding registration', () => {
    const binding = { ...speedInterview, bindingRegistration: true }
    const organisersDeregister = 'Påmeldingen er bindende. Arrangørene må melde deg av om du ikke kan komme.'

    test('is left by one who waits, and not by one with a place', async () => {
        await show(open, { event: binding, registration: { ...registrationIn(1), state: 'WAITING_LIST', slotId: null } })
        expect(page.text()).toContain('Meld meg av ventelisten')
        expect(page.text()).not.toContain(organisersDeregister)

        await page.render(registration(open, { event: binding, registration: registrationIn(1) }))
        expect(page.text()).not.toContain('Meld meg av')
        expect(page.text()).toContain(organisersDeregister)
    })

    test('is said to bind from a place on to one who joins the waiting list', async () => {
        await show(open)
        await page.render(<PopUpProvider>
            {registration(open, { event: binding, eligibility: { ...mayRegister, placeAvailable: false } })}
        </PopUpProvider>)
        await page.press('Meld meg på ventelisten')
        expect(page.text()).toContain('Påmeldingen er bindende fra du får plass.')
    })
})

describe('one whose dots push the opening back', () => {
    const waitsADay = { slots: null, dotPunishment: { type: 'timeout', punishmentMinutes: 24 * 60 } } as const
    const closesAfterTheWait = { ...open, registrationEnd: inHours(48) }
    const closesWithTheWait = { ...open, registrationEnd: new Date(open.registrationStart.getTime() + 24 * HOUR) }

    test('is told that registration is over once it has closed, and not to wait for it', async () => {
        await show(closesAfterTheWait, waitsADay)
        expect(page.text()).toContain('Påmeldingen åpner om')
        expect(page.text()).toContain('Du har prikker og må derfor vente 24 timer etter')

        await page.render(registration(closed, waitsADay))
        expect(buttons()).toEqual(['Påmeldingen er over'])
        expect(page.text()).not.toContain('Påmeldingen åpner om')
        expect(page.text()).not.toContain('Du har prikker')
    })

    test.each([
        ['after registration closes', open],
        ['just as registration closes', closesWithTheWait],
    ])('is told that registration closes first when the wait ends %s', async (_name, period) => {
        await show(period, waitsADay)
        expect(page.text()).toContain('Du har prikker, og påmeldingen stenger før ventetiden din er over.')
        expect(page.text()).not.toContain('Påmeldingen åpner om')
        expect(page.text()).not.toContain('må derfor vente')
        expect(buttonsHeldBack()).toEqual(['Meld meg på'])

        await page.render(registration(closed, waitsADay))
        expect(buttons()).toEqual(['Påmeldingen er over'])
        expect(page.text()).not.toContain('Du har prikker')
    })

    test('is not told to wait when registered already', async () => {
        await show(closesAfterTheWait, { ...waitsADay, registration: registrationIn(1) })
        expect(page.text()).toContain('Meld meg av')
        expect(page.text()).not.toContain('Du har prikker')
    })

    test('is not told to wait once the wait is over', async () => {
        await show({ ...open, registrationStart: inHours(-25) }, waitsADay)
        expect(buttons()).toEqual(['Meld meg på'])
        expect(page.text()).not.toContain('Du har prikker')
    })
})

describe('a phone number required that the user lacks', () => {
    const lacksNumber = { ...mayRegister, phoneNumberMissing: true }

    test('is asked for in place of the button that registers, also before registration opens', async () => {
        await show(open, { slots: null, eligibility: lacksNumber })
        expect(buttons()).toEqual(['Lagre mobilnummeret'])

        await page.render(registration(notOpen, { slots: null, eligibility: lacksNumber }))
        expect(buttons()).toEqual(['Lagre mobilnummeret'])

        const full = { ...lacksNumber, placeAvailable: false }
        await page.render(registration(notOpen, { slots: null, eligibility: full }))
        expect(buttons()).toEqual(['Lagre mobilnummeret'])

        await page.render(registration(open, { slots: null }))
        expect(buttons()).toEqual(['Meld meg på'])
    })

    test('is asked for beside the slots, which are picked meanwhile', async () => {
        await show(open, { eligibility: lacksNumber })
        await page.press('16:15–16:25, ledig')
        expect(slotsPicked()).toEqual(['16:15–16:25, ledig'])
        expect(page.text()).toContain('Lagre mobilnummeret')
        expect(page.text()).not.toContain('Meld meg på')
    })

    test('is saved on their own profile, and not when nothing is written', async () => {
        await show(open, { slots: null, eligibility: lacksNumber })
        await page.press('Lagre mobilnummeret')
        expect(page.text()).toContain('Skriv inn mobilnummeret ditt.')
        expect(mockUpdateProfile).not.toHaveBeenCalled()

        await page.typeIn(page.all('INPUT')[0], '12345678')
        await page.press('Lagre mobilnummeret')
        expect(mockUpdateProfile).toHaveBeenCalledWith(
            { params: { username: user.username } },
            { data: { mobile: '12345678' } },
        )
    })

    test('is not asked for where giving it would not let them register', async () => {
        await show(closed, { slots: null, eligibility: lacksNumber })
        expect(buttons()).toEqual(['Påmeldingen er over'])

        await page.render(registration(open, {
            slots: null,
            eligibility: { ...lacksNumber, seatRefusal: 'Du må ha plass på presentasjonen' },
        }))
        expect(buttons()).toEqual(['Du må ha plass på presentasjonen'])

        await page.render(registration(open, {
            slots: null,
            event: { ...speedInterview, waitingList: false },
            eligibility: { ...lacksNumber, placeAvailable: false },
        }))
        expect(buttons()).toEqual(['Fullt'])
    })
})

describe('what the button that registers says', () => {
    test('is the missing seat, also before registration opens and once it has closed', async () => {
        const lacksSeat = { slots: null, eligibility: { ...mayRegister, seatRefusal: 'Du må ha plass på presentasjonen' } }
        await show(notOpen, lacksSeat)
        expect(buttonsHeldBack()).toEqual(['Du må ha plass på presentasjonen'])
        expect(page.text()).not.toContain('Påmeldingen åpner om')

        await page.render(registration(closed, lacksSeat))
        expect(buttonsHeldBack()).toEqual(['Du må ha plass på presentasjonen'])
    })

    test('is that it is full only once registration has opened', async () => {
        const full = {
            slots: null,
            event: { ...speedInterview, waitingList: false },
            eligibility: { ...mayRegister, placeAvailable: false },
        }
        await show(notOpen, full)
        expect(buttonsHeldBack()).toEqual(['Meld meg på'])
        expect(page.text()).toContain('Påmeldingen åpner om')

        await page.render(registration(open, full))
        expect(buttonsHeldBack()).toEqual(['Fullt'])
    })

    test('is that one banned by their dots is kept out', async () => {
        await show(open, { slots: null, dotPunishment: { type: 'ban' } })
        expect(buttonsHeldBack()).toEqual(['Utestengt på grunn av prikker'])
        expect(page.text()).toContain('Du har for mange prikker')
    })
})

describe('one registered once registration has closed', () => {
    const mayNotLeave = 'Påmeldingsfristen er over. Ta kontakt med arrangørene om du ikke kan komme.'

    test('leaves the waiting list and not a place, and edits no note', async () => {
        await show(open, { registration: registrationIn(1) })
        expect(page.text()).toContain('Meld meg av')
        expect(page.text()).toContain('Oppdater notat')
        expect(page.text()).not.toContain(mayNotLeave)

        await page.render(registration(closed, { registration: registrationIn(1) }))
        expect(page.text()).not.toContain('Meld meg av')
        expect(page.text()).not.toContain('Oppdater notat')
        expect(page.text()).toContain(mayNotLeave)

        await page.render(registration(closed, {
            registration: { ...registrationIn(1), state: 'WAITING_LIST', slotId: null },
        }))
        expect(page.text()).toContain('Meld meg av ventelisten')
        expect(page.text()).not.toContain('Oppdater notat')
        expect(page.text()).not.toContain(mayNotLeave)
    })

    test('is taken off a place, and not off the waiting list, by a button for administrators', async () => {
        await show(closed, { registration: registrationIn(1) }, ['EVENT_ADMIN'])
        expect(buttons()).toContain('Meld meg av som administrator')

        await page.render(registration(closed, {
            registration: { ...registrationIn(1), state: 'WAITING_LIST', slotId: null },
        }))
        expect(buttons()).not.toContain('Meld meg av som administrator')
    })
})

describe('asking to be deregistered', () => {
    const binding = { ...speedInterview, bindingRegistration: true }
    const askLabel = 'Be om å bli meldt av'
    const asked = (state: 'OPEN' | 'DENIED') => (
        { ...registrationIn(1), deregistrationRequest: { state, requestedAt: inHours(-1) } }
    )

    test('is offered one with a place on a binding event that has not started', async () => {
        await show(open, { event: binding, registration: registrationIn(1) })
        expect(page.text()).toContain(askLabel)

        for (const props of [
            { registration: registrationIn(1) },
            { event: { ...binding, eventStart: inHours(-1) }, registration: registrationIn(1) },
            { event: binding, registration: { ...registrationIn(1), attendedAt: new Date() } },
            { event: binding, registration: { ...registrationIn(1), state: 'WAITING_LIST' as const, slotId: null } },
        ]) {
            await page.render(registration(open, props))
            expect(page.text()).not.toContain(askLabel)
        }
    })

    test('says first what it is likely to cost in dots, and sends what was said', async () => {
        await show(open, { event: binding, registration: { ...registrationIn(1), deregistrationDots: 3 } })
        expect(page.text()).toContain('Ber du om å bli meldt av nå, gir det trolig 3 prikker. Arrangørene bestemmer.')
        await page.press(askLabel)
        expect(mockRequestDeregistration).toHaveBeenCalledWith(
            { params: { registrationId: 1, toldDots: 3 } },
            { data: { reason: '' } },
        )

        await page.render(registration(open, { event: binding, registration: registrationIn(1) }))
        expect(page.text()).toContain('gir det trolig ingen prikker')
    })

    test('is answered with how it stands, and offered again once denied', async () => {
        await show(open, { event: binding, registration: asked('OPEN') })
        expect(page.text()).toContain('har plassen din til arrangørene har svart')
        expect(page.text()).not.toContain(askLabel)

        await page.render(registration(open, { event: binding, registration: asked('DENIED') }))
        expect(page.text()).toContain('Arrangørene har avslått at du meldes av')
        expect(page.text()).toContain(askLabel)
    })

    test('leaves one who may not ask to contact the organisers, unless they wait for an answer', async () => {
        const contact = 'Påmeldingen er bindende. Ta kontakt med arrangørene om du ikke kan komme.'
        const begun = { ...binding, eventStart: inHours(-1) }

        await show(open, { event: begun, registration: registrationIn(1) })
        expect(page.text()).toContain(contact)
        await page.render(registration(open, { event: begun, registration: asked('DENIED') }))
        expect(page.text()).toContain(contact)
        await page.render(registration(open, {
            event: binding,
            registration: { ...registrationIn(1), attendedAt: new Date() },
        }))
        expect(page.text()).toContain(contact)

        await page.render(registration(open, { event: begun, registration: asked('OPEN') }))
        expect(page.text()).not.toContain('Ta kontakt')
        for (const answer of [registrationIn(1), asked('OPEN'), asked('DENIED')]) {
            await page.render(registration(open, { event: binding, registration: answer }))
            expect(page.text()).not.toContain('Ta kontakt')
        }
    })
})

type Props = ComponentProps<typeof RegistrationUIComponent>

async function show(period: typeof open, props: Partial<Props> = {}, permissions: Permission[] = []) {
    mockSession = testSession({ user, permissions })
    page = await mountedInFakeDocument(registration(period, props))
}

function registration(period: typeof open, props: Partial<Props> = {}) {
    return <RegistrationUI
        pages={speedInterviewPages}
        event={speedInterview}
        variant={{ id: 1, ...period, takesRegistration: true }}
        registration={null}
        slots={[slotAt(0, 1, false), slotAt(15, 2), slotAt(30, 3)]}
        dotPunishment={null}
        eligibility={mayRegister}
        access={{
            published: true,
            canBeViewedBy: 'ALL',
            adminVisibility: { requirements: [{ conditions: [] }] },
            creatorId: null,
            quotaVisibilities: [{ requirements: [] }],
            companyId: null,
        }}
        variantQuotaVisibilities={[{ requirements: [] }]}
        {...props}
    />
}

function registrationIn(slotId: number): NonNullable<Props['registration']> {
    return {
        id: 1,
        state: 'IN_QUOTA',
        note: null,
        userId: user.id,
        slotId,
        attendedAt: null,
        deregistrationRequest: null,
        deregistrationDots: 0,
    }
}

function buttons() {
    return page.all('BUTTON').map(textOf)
}

function buttonsHeldBack() {
    return page.all('BUTTON').filter(button => propsOf(button).disabled === true).map(textOf)
}

function slotButtons() {
    return page.all('LI').flatMap(item => page.all('BUTTON').filter(button => button.parentNode === item))
}

function slotsPicked() {
    return slotButtons().filter(slot => propsOf(slot)['aria-pressed'] === true).map(textOf)
}

function slotsHeldBack() {
    return slotButtons().filter(slot => propsOf(slot).disabled === true).map(textOf)
}
