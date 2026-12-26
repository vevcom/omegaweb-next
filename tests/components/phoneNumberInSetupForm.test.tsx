import { createAdministrators } from 'tests/eventSetup'
import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { eventOperations } from '@/services/events/operations'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type * as EventActions from '@/capabilities/events/actions'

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

// Each is saved with the opposite of what its kind starts with.
describe.each([
    { kind: 'ORDINARY', requiresPhoneNumber: true },
    { kind: 'COMPANY_PRESENTATION', requiresPhoneNumber: false },
] as const)('the switch of an event of the kind $kind saved with $requiresPhoneNumber', ({ kind, requiresPhoneNumber }) => {
    let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

    beforeEach(async () => {
        mockSave.mockClear()
        const { setupOf, SetupFormInPopUp } = await loading
        const { id } = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind,
                name: 'Med bryter',
                requiresPhoneNumber,
                visibilityAdminRequirements: await createAdministrators(`phone-${kind}`),
            },
        })
        page = await mountedInFakeDocument(<SetupFormInPopUp {...await setupOf(id)} />)
        await page.press('Administrer')
    })

    afterEach(async () => {
        await page.unmount()
    })

    test('shows what is saved, and keeps it through a save of something else', async () => {
        const isOn = () => propsOf(inputOf('Krever mobilnummer')).checked
        expect(isOn()).toBe(requiresPhoneNumber)

        await page.typeIn(inputOf('Sted'), 'Lophtet')
        await page.press('Lagre')

        expect(mockSave).toHaveBeenCalledTimes(1)
        expect(mockSave.mock.calls[0][1]).toEqual({
            data: expect.objectContaining({ location: 'Lophtet', requiresPhoneNumber }),
        })
        expect(isOn()).toBe(requiresPhoneNumber)
    })

    /** The input a label names, or the one it stands around. */
    function inputOf(name: string) {
        const label = page.all('LABEL').find(node => textOf(node) === name)
        const input = page.all('INPUT').find(node => label && (
            node.parentNode === label || propsOf(node).id === propsOf(label).htmlFor
        ))
        if (!input) throw new Error(`No input "${name}".`)
        return input
    }
})
