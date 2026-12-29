import { createAdministrators } from 'tests/eventSetup'
import { below, mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { eventOperations } from '@/services/events/operations'
import { afterEach, beforeAll, expect, jest, test } from '@jest/globals'
import { z } from 'zod'
import type * as EventActions from '@/capabilities/events/actions'
import type { PropTypes } from '@/components/Event/EventSetupForm'
import type { VariantSetup } from '@/services/events/setupDraft'

const mockSession = { loading: false, session: testSession({ permissions: ['EVENT_ADMIN'] }) }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/events')
const mockSave = jest.fn((...input: unknown[]) => Promise.resolve({ success: input.length > 0, data: {} }))

// The session, the router and the domain are read from providers a page has, and the save alone is replaced, to read
// what is sent. The form is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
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

const eventStart = new Date('2027-01-20T16:15')
const eventEnd = new Date('2027-01-20T19:00')
const unsaved = 'Du har ulagrede endringer.'
const sentSchema = z.object({ data: z.object({
    variants: z.array(z.object({ quotas: z.array(z.object({ places: z.number() })) })),
}) })

let list: PropTypes
let slotted: PropTypes
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

// The list has five places, and the slotted variant three slots.
beforeAll(async () => {
    list = await eventWithVariant('Med liste', 5, {})
    slotted = await eventWithVariant('Med tidsluker', 3, {
        registrationType: 'SLOTTED',
        slotsStart: eventStart,
        slotMinutes: 10,
        breakMinutes: 5,
        totalMinutes: 40,
    })
})

afterEach(async () => {
    await page.unmount()
})

test('a list made slotted has a place for each slot, which follow the schedule as it is typed and are saved', async () => {
    await opened(list)
    expect(places()).toEqual({ typed: ['5'], following: [], bars: [5] })

    await choose('Tidsluker')
    expect(places()).toEqual({ typed: [], following: ['8, én per tidsluke'], bars: [8] })
    await typeMinutes('Varer i alt, minutter', '40')
    expect(places()).toEqual({ typed: [], following: ['3, én per tidsluke'], bars: [3] })
    expect(await sentPlaces()).toEqual([[3]])
})

test('a schedule that gives no slots leaves the last number of them, which a list then starts from', async () => {
    await opened(list)
    await choose('Tidsluker')
    await typeMinutes('Varer i alt, minutter', '40')
    await typeMinutes('Hver tidsluke, minutter', '')
    expect(places()).toEqual({ typed: [], following: ['Én per tidsluke'], bars: [3] })

    await choose('Liste')
    expect(places()).toEqual({ typed: ['3'], following: [], bars: [3] })
    await choose('Tidsluker')
    await typeMinutes('Hver tidsluke, minutter', '15')
    expect(places()).toEqual({ typed: [], following: ['2, én per tidsluke'], bars: [2] })
})

test('a second quota leaves the places to be typed, from all in the first, until it is taken away', async () => {
    await opened(slotted)
    await choose('Kvoter')
    expect(places()).toEqual({ typed: ['3', '0'], following: [], bars: [3, 0] })
    await typeMinutes('Varer i alt, minutter', '55')
    expect(places()).toEqual({ typed: ['3', '0'], following: [], bars: [3, 0] })
    expect(page.text()).toContain('3 av 4 tidsluker er delt ut på kvotene.')

    await page.press(page.all('BUTTON').filter(button => propsOf(button)['aria-label'] === 'Fjern kvoten')[1])
    expect(places()).toEqual({ typed: [], following: ['4, én per tidsluke'], bars: [4] })
    expect(await sentPlaces()).toEqual([[4]])
})

test('each of several variants follows its own schedule', async () => {
    await opened(slotted)
    await choose('Varianter')
    await typeMinutes('Varer i alt, minutter', '25', 1)

    expect(places()).toEqual({ typed: [], following: ['3, én per tidsluke', '2, én per tidsluke'], bars: [3, 2] })
    expect(await sentPlaces()).toEqual([[3], [2]])
})

test('what is discarded goes back to the places that are saved', async () => {
    await opened(list)
    await choose('Tidsluker')
    await page.press('Forkast')
    expect(places()).toEqual({ typed: ['5'], following: [], bars: [5] })
    await page.unmount()

    await opened(slotted)
    await typeMinutes('Varer i alt, minutter', '55')
    expect(places().following).toEqual(['4, én per tidsluke'])
    await page.press('Forkast')
    expect(places()).toEqual({ typed: [], following: ['3, én per tidsluke'], bars: [3] })
    expect(page.text()).not.toContain(unsaved)
})

test('places saved as another number than the slots are put right as the form opens, which is no change', async () => {
    const [variant] = slotted.event.variants
    const quotas = variant.quotas.map(quota => ({ ...quota, places: 7 }))
    await opened({ ...slotted, event: { ...slotted.event, variants: [{ ...variant, quotas }] } })

    expect(places()).toEqual({ typed: [], following: ['3, én per tidsluke'], bars: [3] })
    expect(page.text()).not.toContain(unsaved)
    await page.typeIn(inputs('Kort info over påmeldingen, for eksempel når de skal møte')[0], 'Møt i kantina')
    expect(await sentPlaces()).toEqual([[3]])
})

async function eventWithVariant(name: string, placesOfQuota: number, fields: Partial<VariantSetup>) {
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name,
            location: 'EL5',
            eventStart,
            eventEnd,
            visibilityAdminRequirements: await createAdministrators(name),
        },
    })
    await eventOperations.saveSetup.internalCall({
        params: { id },
        data: { variants: [{
            name: 'Påmelding',
            registrationStart: new Date('2027-01-01T12:00'),
            registrationEnd: eventStart,
            quotas: [{ name: 'Alle', places: placesOfQuota, visibilityRequirements: [] }],
            ...fields,
        }] },
    })
    return await (await loading).setupOf(id)
}

async function opened(setup: PropTypes) {
    const { SetupFormInPopUp } = await loading
    mockSave.mockClear()
    // Saved anew for each test, since a form of what the last save started from waits for that save.
    const event = { ...setup.event, updatedAt: new Date() }
    page = await mountedInFakeDocument(<SetupFormInPopUp {...setup} event={event} />)
    await page.press('Administrer')
}

/** Presses the first card of this title, whose hint is part of its text. */
async function choose(title: string) {
    const card = page.all('BUTTON').map(textOf).find(text => text.startsWith(title))
    if (card === undefined) throw new Error(`No card "${title}".`)
    await page.press(card)
}

async function typeMinutes(label: string, minutes: string, variant = 0) {
    await page.typeIn(inputs(label)[variant], minutes)
}

function inputs(label: string) {
    return page.all('INPUT').filter(input => propsOf(input).placeholder === label)
}

/** The places of the quotas as the form shows them: in a field, as text that follows the slots, and as each bar has them. */
function places() {
    return {
        typed: inputs('Plasser').map(input => String(propsOf(input).value)),
        following: page.all('SPAN').filter(holdsTextAlone).map(textOf).filter(text => /én per tidsluke$/i.test(text)),
        bars: page.all('DIV').flatMap(node => {
            const [, held] = /^\d+ av (\d+) plasser er tatt$/.exec(String(propsOf(node)['aria-label'])) ?? []
            return held === undefined ? [] : [Number(held)]
        }),
    }
}

function holdsTextAlone(node: Parameters<typeof below>[0]) {
    return below(node).every(child => child.nodeName === undefined)
}

/** The places of the quotas of each variant as the save is sent them. */
async function sentPlaces() {
    await page.press('Lagre')
    expect(mockSave).toHaveBeenCalledTimes(1)
    return sentSchema.parse(mockSave.mock.calls[0][1]).data.variants
        .map(variant => variant.quotas.map(quota => quota.places))
}
