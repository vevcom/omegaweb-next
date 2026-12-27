import { createAdministrators } from 'tests/eventSetup'
import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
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
    setup = await setupWithGuests(['Påmelding'])
})

beforeEach(() => {
    mockSave.mockClear()
})

afterEach(async () => {
    await page.unmount()
})

describe('a save that removes everyone from a variant', () => {
    beforeEach(() => openWithOtherSlots(setup))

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

test('a save that removes everyone from several variants names each in its question', async () => {
    await openWithOtherSlots(await setupWithGuests(['Morgen', 'Formiddag', 'Kveld']))
    for (const card of page.all('BUTTON').filter(button => textOf(button) === removeEveryone())) await page.press(card)
    await page.press('Lagre')

    expect(page.text()).toContain('melder av alle de 3 påmeldte til Morgen, Formiddag og Kveld, også')
})

/** The setup form of a speed interview with a slotted variant of each name, in each of which a guest holds a slot. */
async function setupWithGuests(variantNames: string[]) {
    const eventStart = new Date(Math.floor(Date.now() / HOUR) * HOUR + 48 * HOUR)
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'SPEED_INTERVIEW',
            name: 'Intervju',
            location: 'EL5',
            eventStart,
            eventEnd: new Date(eventStart.getTime() + 3 * HOUR),
            visibilityAdminRequirements: await createAdministrators(`everyone-removed-${variantNames.length}`),
        },
    })
    await eventOperations.saveSetup.internalCall({
        params: { id },
        data: { variants: variantNames.map(name => ({
            name,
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
        })) },
    })
    const variants = await prisma.eventVariant.findMany({ where: { eventId: id }, select: { id: true, slots: { take: 1 } } })
    for (const { id: variantId, slots: [slot] } of variants) {
        await eventRegistrationOperations.createGuest.internalCall({
            params: { eventId: id },
            data: { name: 'Gjest', note: '', variantId, slotId: slot.id },
        })
    }
    return await (await loading).setupOf(id)
}

/** Opens the setup form and gives every variant other slots than those saved. */
async function openWithOtherSlots(opened: PropTypes) {
    const { SetupFormInPopUp } = await loading
    // Saved anew for each test, since a form of what the last save started from waits for that save.
    const event = { ...opened.event, updatedAt: new Date() }
    page = await mountedInFakeDocument(<SetupFormInPopUp {...opened} event={event} />)
    await page.press('Administrer')
    const minutes = page.all('INPUT').filter(input => propsOf(input).placeholder === 'Hver tidsluke, minutter')
    if (minutes.length === 0) throw new Error('The form asks for no length of the slots.')
    for (const input of minutes) await page.typeIn(input, '5')
}

/** The card that removes everyone, by its title and its hint. */
function removeEveryone() {
    return 'Meld av alleAlle påmeldte til varianten, også de på ventelisten. Det de har betalt, gis tilbake. '
        + 'Er noen markert som betalt, må dere betale tilbake selv'
}
