import { createAdministrators } from 'tests/eventSetup'
import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { DomainContext } from '@/lib/sites/context'
import { companyOperations } from '@/services/careers/companies/operations'
import { readEventAccess } from '@/services/events/access'
import { eventOperations } from '@/services/events/operations'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type * as EventActions from '@/capabilities/events/actions'
import type { PropTypes } from '@/components/Event/EventSetupForm'

const mockSession = { loading: false, session: testSession({ permissions: ['EVENT_ADMIN', 'COMPANY_USE'] }) }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/events')
const mockSave = jest.fn(() => Promise.resolve({ success: true, data: {} }))

// The session, the router and the domain are read from providers a page has, and the save alone is replaced, to be
// counted. The list is read by its own action from the database. An element that comes into view is told of by the
// browser, and here the end of the list always is. The form is imported after the mocks.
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
jest.mock('react-intersection-observer', () => ({ useInView: () => [() => undefined, true] }))
const loading = Promise.all([
    import('@/components/Event/EventSetupForm'),
    import('@/components/PopUp/PopUp'),
    import('@/contexts/PopUp'),
    import('@/components/UI/Tabs'),
])
let companyId: number
let setup: PropTypes
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    const eventStart = new Date(Date.now() + 48 * 60 * 60 * 1000)
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'COMPANY_PRESENTATION',
            name: 'Presentasjon',
            location: 'EL5',
            eventStart,
            eventEnd: new Date(eventStart.getTime() + 60 * 60 * 1000),
            visibilityAdminRequirements: await createAdministrators('company-picked'),
        },
    })
    companyId = (await companyOperations.create.internalCall({
        data: { name: 'Bedrift AS', description: 'Beskrivelse av bedriften' },
    })).id
    setup = {
        event: await eventOperations.read.internalCall({ params: { id } }),
        access: await readEventAccess.internalCall({ prisma, params: { id } }),
        adminVisibilityKnown: true,
        config: omegaEventPages,
        eventTags: [],
        committees: null,
        ledgerAccounts: [],
    }
})

beforeEach(async () => {
    mockSave.mockClear()
    const [
        { default: EventSetupForm, eventSetupTabs },
        { default: PopUp },
        { default: PopUpProvider },
        { default: Tabs },
    ] = await loading
    // The event's page has the form in a pop-up of the app's own provider.
    page = await mountedInFakeDocument(<PopUpProvider>
        <PopUp popUpKey="admin" customShowButton={open => <button type="button" onClick={open}>Administrer</button>}>
            <Tabs tabs={eventSetupTabs} label="Administrer"><EventSetupForm {...setup} /></Tabs>
        </PopUp>
    </PopUpProvider>)
    await page.press('Administrer')
    await page.press('Velg bedrift')
    await listed()
})

afterEach(async () => {
    await page.unmount()
})

describe('the companies opened from the setup form', () => {
    test('are searched with Enter without the form being saved', async () => {
        await page.pressEnterIn(searchOfList())

        expect(mockSave).not.toHaveBeenCalled()
        expect(page.text()).toContain('Ingen bedrift')
    })

    test('are closed alone by Escape, which the pop-up of the form behind them never hears', async () => {
        const pickable = () => page.all('BUTTON').map(button => propsOf(button)['aria-label'])
        expect(await page.releaseKeyIn(searchOfList(), 'a')).toEqual({ reachedWindow: true })
        expect(pickable()).toContain('Velg Bedrift AS')

        // Every open pop-up closes on an Escape that reaches the window.
        expect(await page.releaseKeyIn(searchOfList(), 'Escape')).toEqual({ reachedWindow: false })
        expect(pickable()).not.toContain('Velg Bedrift AS')
        expect(page.all('BUTTON').map(textOf)).toContain('Lagre')
    })

    test('are closed by a pick, which stands in the form unsaved', async () => {
        expect(page.text()).not.toContain('Du har ulagrede endringer.')
        await page.press('Velg Bedrift AS')

        expect(page.all('BUTTON').map(button => propsOf(button)['aria-label'])).not.toContain('Velg Bedrift AS')
        expect(page.text()).toContain('BedriftBedrift AS')
        expect(page.text()).toContain('Du har ulagrede endringer.')
        expect(mockSave).not.toHaveBeenCalled()

        await page.press('Lagre')
        expect(mockSave.mock.calls).toEqual([
            [{ params: { id: setup.event.id } }, { data: expect.objectContaining({ companyId }) }],
        ])
    })
})

function searchOfList() {
    const search = page.all('INPUT').find(input => propsOf(input).placeholder === 'Søk etter navn')
    if (!search) throw new Error('The list has no search.')
    return search
}

/** Waits until the list has read the companies. */
async function listed() {
    for (let round = 0; round < 100 && !page.text().includes('Bedrift AS'); round++) {
        await act(() => new Promise(resolve => setTimeout(resolve, 20)))
    }
}
