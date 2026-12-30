import { createAdministrators } from 'tests/eventSetup'
import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { DomainContext } from '@/lib/sites/context'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { slotScheduleSetupOf } from '@/services/events/slots/schedule'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type * as EventActions from '@/capabilities/events/actions'
import type { PropTypes } from '@/components/Event/EventSetupForm'

const mockSession = { loading: false, session: testSession({ permissions: ['EVENT_ADMIN'] }) }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/events')
const mockSave = jest.fn((...input: unknown[]) => Promise.resolve({ success: input.length > 0, data: {} }))

// The session, the router and the domain are read from providers a page has, and the save alone is replaced, to be
// counted. The form is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSession.session) },
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../src/app/_capabilities/events/actions', () => ({
    ...jest.requireActual<typeof EventActions>('../../src/app/_capabilities/events/actions'),
    saveEventSetupAction: mockSave,
}))
const loading = import('./setupFormFixtures')

const HOUR = 60 * 60 * 1000
const question = 'Lagringen melder av alle de 1 påmeldte til Påmelding'
let setup: PropTypes
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    const eventStart = new Date(Math.floor(Date.now() / HOUR) * HOUR + 48 * HOUR)
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'SPEED_INTERVIEW',
            name: 'Intervju',
            location: 'EL5',
            eventStart,
            eventEnd: new Date(eventStart.getTime() + 3 * HOUR),
            visibilityAdminRequirements: await createAdministrators('everyone-removed'),
        },
    })
    await eventOperations.saveSetup.internalCall({
        params: { id },
        data: { variants: [{
            name: 'Påmelding',
            registrationType: 'SLOTTED',
            registrationStart: new Date(Date.now() - HOUR),
            registrationEnd: new Date(Date.now() + 24 * HOUR),
            takesPayment: false,
            ...slotScheduleSetupOf({
                start: eventStart,
                slotMinutes: 10,
                breakMinutes: 5,
                totalMinutes: 40,
                longBreakEveryMinutes: null,
                longBreakMinutes: null,
            }),
            quotas: [{ name: 'Alle', places: 3, visibilityRequirements: [] }],
        }] },
    })
    const slot = await prisma.eventSlot.findFirstOrThrow({ where: { variant: { eventId: id } } })
    await eventRegistrationOperations.createGuest.internalCall({
        params: { eventId: id },
        data: { name: 'Gjest', note: '', slotId: slot.id },
    })
    setup = await (await loading).setupOf(id)
})

beforeEach(async () => {
    mockSave.mockClear()
    const { SetupFormInPopUp } = await loading
    // Saved anew for each test, since a form of what the last save started from waits for that save.
    const event = { ...setup.event, updatedAt: new Date() }
    page = await mountedInFakeDocument(<SetupFormInPopUp {...setup} event={event} />)
    await page.press('Administrer')
    const minutes = page.all('INPUT').find(input => propsOf(input).placeholder === 'Hver tidsluke, minutter')
    if (!minutes) throw new Error('The form asks for no length of the slots.')
    await page.typeIn(minutes, '5')
})

afterEach(async () => {
    await page.unmount()
})

describe('a save that removes everyone from a variant', () => {
    test('asks first, and sends nothing before it is answered yes', async () => {
        await page.press(removeEveryone())
        await page.press('Lagre')
        expect(page.text()).toContain(question)
        expect(mockSave).not.toHaveBeenCalled()

        await page.press('Ja')
        expect(mockSave).toHaveBeenCalledTimes(1)
    })

    test('sends nothing and keeps what is changed when answered no', async () => {
        await page.press(removeEveryone())
        await page.press('Lagre')
        await page.press('Nei')

        expect(mockSave).not.toHaveBeenCalled()
        expect(page.text()).not.toContain(question)
        expect(page.text()).toContain('Du har ulagrede endringer.')
        expect(propsOf(page.labelled('BUTTON', removeEveryone()))['aria-pressed']).toBe(true)
    })

    test('is told from one that places each, which asks nothing', async () => {
        await page.press('Lagre')

        expect(page.text()).not.toContain(question)
        expect(mockSave).toHaveBeenCalledTimes(1)
    })
})

/** The card that removes everyone, by its title and its hint. */
function removeEveryone() {
    return 'Meld av alleAlle påmeldte til varianten, også de på ventelisten. Det de har betalt, gis tilbake. '
        + 'Er noen markert som betalt, må dere betale tilbake selv'
}
