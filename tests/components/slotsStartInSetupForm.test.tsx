import { createAdministrators } from 'tests/eventSetup'
import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { eventOperations } from '@/services/events/operations'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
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

const first = ['2027-01-20T16:15', '2027-01-20T19:00'] as const
const second = ['2027-01-21T17:00', '2027-01-21T20:00'] as const
const sentSchema = z.object({ data: z.object({ variants: z.array(z.object({ slotsStart: z.date() })) }) })
const byHand = '2027-01-20T16:30'

let draft: PropTypes
let withList: PropTypes
let withSlots: PropTypes
let withTime: PropTypes
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    const { setupOf } = await loading
    const visibilityAdminRequirements = await createAdministrators('slots-start')
    const { id: draftId } = await eventOperations.create.internalCall({
        params: {},
        data: { kind: 'SPEED_INTERVIEW', name: 'Uten tid', visibilityAdminRequirements },
    })
    const { id: withTimeId } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'SPEED_INTERVIEW',
            name: 'Med tid',
            location: 'EL5',
            eventStart: new Date(first[0]),
            eventEnd: new Date(first[1]),
            visibilityAdminRequirements,
        },
    })
    draft = await setupOf(draftId)
    withList = await setupOf(await draftWithVariant('Med liste', {}))
    withSlots = await setupOf(await draftWithVariant('Med tidsluker', {
        registrationType: 'SLOTTED',
        slotsStart: new Date(byHand),
        slotMinutes: 10,
        breakMinutes: 5,
        totalMinutes: 40,
    }))
    withTime = await setupOf(withTimeId)
})

afterEach(async () => {
    await page.unmount()
})

describe.each([
    ['without a time', () => draft],
    ['with a time', () => withTime],
])('the start of the slots in the form of an event saved %s', (_, event) => {
    const orders: Record<string, (() => Promise<void>)[]> = {
        'registration turned on after the time': [() => move(first), share],
        'several variants after the time': [share, () => move(first), () => choose('Varianter')],
        'a variant added later': [
            share, () => choose('Varianter'), () => move(first), () => page.press(' Legg til variant'),
        ],
        'a list and slots again': [share, () => move(first), () => choose('Liste'), () => choose('Tidsluker')],
        'a list, the time and slots again': [
            share, () => choose('Liste'), () => move(first), () => choose('Tidsluker'),
        ],
        'the time moved while it is a list': [
            share, () => move(second), () => choose('Liste'), () => move(first), () => choose('Tidsluker'),
        ],
    }

    test.each(Object.entries(orders))('follows the time after %s', async (__, steps) => {
        await opened(event())
        for (const step of steps) await step()
        await move(second)

        expect(new Set(starts())).toEqual(new Set([second[0]]))
        expect(await sentStarts()).toEqual(starts().map(start => new Date(start)))
    })

    test('stays as it was set or emptied by hand, also after a list and slots again', async () => {
        await opened(event())
        await share()
        await move(first)
        await page.typeIn(dates('Første tidsluke starter')[0], byHand)
        await choose('Liste')
        await choose('Tidsluker')
        await move(second)
        expect(starts()).toEqual([byHand])

        await page.typeIn(dates('Første tidsluke starter')[0], '')
        await choose('Liste')
        await choose('Tidsluker')
        await move(first)
        expect(starts()).toEqual([''])
    })
})

describe('the start of the slots of a saved variant', () => {
    test('follows the time where the variant is saved as a list and made slotted after the time', async () => {
        await opened(withList)
        await move(first)
        await choose('Tidsluker')
        await move(second)

        expect(starts()).toEqual([second[0]])
    })

    test('stays as it is saved, while that of a variant added follows the time', async () => {
        await opened(withSlots)
        await move(first)
        await choose('Varianter')
        expect(starts()).toEqual([byHand, first[0]])

        await move(second)
        expect(starts()).toEqual([byHand, second[0]])
        expect(await sentStarts()).toEqual(starts().map(start => new Date(start)))
    })
})

/** A draft without a time, saved with one variant. */
async function draftWithVariant(name: string, fields: Partial<VariantSetup>) {
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: { kind: 'ORDINARY', name, visibilityAdminRequirements: await createAdministrators(name) },
    })
    await eventOperations.saveSetup.internalCall({
        params: { id },
        data: { variants: [{
            name: 'Påmelding',
            registrationStart: new Date(first[0]),
            registrationEnd: new Date(first[1]),
            quotas: [{ name: 'Alle', places: 3, visibilityRequirements: [] }],
            ...fields,
        }] },
    })
    return id
}

async function opened(setup: PropTypes) {
    const { SetupFormInPopUp } = await loading
    mockSave.mockClear()
    // Saved anew for each test, since a form of what the last save started from waits for that save.
    const event = { ...setup.event, updatedAt: new Date() }
    page = await mountedInFakeDocument(<SetupFormInPopUp {...setup} event={event} />)
    await page.press('Administrer')
}

function share() {
    return choose('Felles plasser')
}

/** Presses the first card of this title, whose hint is part of its text. */
async function choose(title: string) {
    const card = page.all('BUTTON').map(textOf).find(text => text.startsWith(title))
    if (card === undefined) throw new Error(`No card "${title}".`)
    await page.press(card)
}

async function move([from, to]: readonly [string, string]) {
    await page.typeIn(dates('Slutt')[0], to)
    await page.typeIn(dates('Start')[0], from)
}

function dates(label: string) {
    const ids = page.all('LABEL').filter(node => textOf(node) === label).map(node => propsOf(node).htmlFor)
    return page.all('INPUT').filter(input => ids.includes(propsOf(input).id))
}

function starts() {
    return dates('Første tidsluke starter').map(input => input.value ?? '')
}

/** The starts of the variants as the save is sent them. */
async function sentStarts() {
    await page.press('Lagre')
    expect(mockSave).toHaveBeenCalledTimes(1)
    return sentSchema.parse(mockSave.mock.calls[0][1]).data.variants.map(variant => variant.slotsStart)
}
