import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { displayDefaultInputValue } from '@/lib/dates/displayDefaultInputValue'
import { DomainContext } from '@/lib/sites/context'
import { readEventAccess } from '@/services/events/access'
import { eventOperations } from '@/services/events/operations'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import type * as EventActions from '@/capabilities/events/actions'
import type { Data } from '@/services/serviceOperation'

const DAY = 24 * 60 * 60 * 1000

const mockSession = { loading: false, session: testSession({ permissions: ['EVENT_ADMIN'] }) }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/events')
const mockSave = jest.fn((
    target: { params: { id: number } },
    values: { data: Data<typeof eventOperations.saveSetup> },
) => Promise.resolve({ success: true, data: { ...target, ...values } }))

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
const loading = Promise.all([import('@/components/Event/EventSetupForm'), import('@/components/UI/Tabs')])

let eventId: number
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

// A draft whose start, which nobody has set, has passed since it was created.
beforeEach(async () => {
    mockSave.mockClear()
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: { kind: 'ORDINARY', name: 'Utkast', visibilityAdminRequirements: [{ conditions: [] }] },
    })
    const passed = new Date(Date.now() - DAY)
    await prisma.event.update({ where: { id }, data: { eventStart: passed, eventEnd: passed } })
    eventId = id

    const [{ default: EventSetupForm, eventSetupTabs }, { default: Tabs }] = await loading
    page = await mountedInFakeDocument(<Tabs tabs={eventSetupTabs} label="Administrer">
        <EventSetupForm
            event={await eventOperations.read.internalCall({ params: { id } })}
            access={await readEventAccess.internalCall({ prisma, params: { id } })}
            adminVisibilityKnown
            config={omegaEventPages}
            eventTags={[]}
            committees={null}
            ledgerAccounts={[]}
        />
    </Tabs>)
})

afterEach(async () => {
    await page.unmount()
})

test('the first variant closes at the start the form holds, which the save takes', async () => {
    const eventStart = inputValueIn(21 * DAY)
    await page.typeIn(dateInput('Slutt'), inputValueIn(22 * DAY))
    await page.typeIn(dateInput('Start'), eventStart)
    await turnRegistrationOn()

    expect(propsOf(dateInput('Påmelding stenger')).defaultValue).toBe(eventStart)
    await page.press('Lagre')
    const [target, values] = mockSave.mock.calls[0]
    await eventOperations.saveSetup.internalCall({ ...target, ...values })
    expect(await prisma.eventVariant.findMany({ where: { eventId } }))
        .toMatchObject([{ registrationEnd: new Date(eventStart) }])
})

test('the first variant has no closing while the start is emptied, and is refused until it is given one', async () => {
    await page.typeIn(dateInput('Start'), '')
    await turnRegistrationOn()

    expect(propsOf(dateInput('Påmelding stenger')).defaultValue).toBeUndefined()
    await page.typeIn(dateInput('Slutt'), inputValueIn(22 * DAY))
    await page.typeIn(dateInput('Start'), inputValueIn(21 * DAY))
    await page.press('Lagre')
    expect(page.text()).toContain('Påmeldingsslutt er ugyldig')
    expect(mockSave).not.toHaveBeenCalled()
})

function inputValueIn(milliseconds: number) {
    return displayDefaultInputValue(new Date(Date.now() + milliseconds), true)
}

function dateInput(label: string) {
    const { htmlFor } = propsOf(page.labelled('LABEL', label))
    const input = page.all('INPUT').find(node => propsOf(node).id === htmlFor)
    if (!input) throw new Error(`No input "${label}".`)
    return input
}

async function turnRegistrationOn() {
    const card = page.all('BUTTON').map(textOf).find(text => text.startsWith('Felles plasser'))
    if (card === undefined) throw new Error('No card for shared places.')
    await page.press(card)
}
