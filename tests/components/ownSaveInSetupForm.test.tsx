import { createAdministrators } from 'tests/eventSetup'
import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { eventLinks } from '@/pageKits/events/links'
import { prisma } from '@/prisma-pn-client-instance'
import { DomainContext } from '@/lib/sites/context'
import { eventOperations } from '@/services/events/operations'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act, Suspense, use, useState } from 'react'
import type * as EventActions from '@/capabilities/events/actions'
import type { PropTypes } from '@/components/Event/EventSetupForm'
import type { Data } from '@/services/serviceOperation'
import type { ReactNode } from 'react'

const mockSession = { loading: false, session: testSession({ permissions: ['EVENT_ADMIN'] }) }
const mockHere = { domain: DomainContext.fromAppPath('omega.ntnu.no', '/events') }
const mockRouter = { refresh: jest.fn(), push: jest.fn() }
const mockAnswer = { held: Promise.resolve() }
const mockSave = async (
    target: { params: { id: number } },
    values: { data: Data<typeof eventOperations.saveSetup> },
) => {
    await mockAnswer.held
    return { success: true, data: await eventOperations.saveSetup.internalCall({ ...target, ...values }) }
}

// The session, the router and the domain are read from providers a page has, and the save is held until the test lets
// it go. The form is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockHere.domain }))
jest.mock('../../src/app/_capabilities/events/actions', () => ({
    ...jest.requireActual<typeof EventActions>('../../src/app/_capabilities/events/actions'),
    saveEventSetupAction: mockSave,
}))
const loading = import('./setupFormFixtures')

let id: number
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    const event = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Alfatreff',
            location: 'EL5',
            visibilityAdminRequirements: await createAdministrators('own-save'),
        },
    })
    id = event.id
    mockHere.domain = DomainContext.fromAppPath('omega.ntnu.no', eventLinks(omegaEventPages).event(event))
    const { setupOf, SetupFormInPopUp } = await loading
    page = await mountedInFakeDocument(<Page read={() => setupOf(id)} first={await setupOf(id)} Shown={SetupFormInPopUp} />)
    await page.press('Administrer')
})

afterEach(async () => {
    await page.unmount()
})

test('a form opened again while its save is on its way waits for it, and its next save is of what that left', async () => {
    let answer = () => {}
    mockAnswer.held = new Promise(resolve => {
        answer = resolve
    })
    await page.typeIn(place(), 'EL6')
    await page.press('Lagre')
    await page.press('Lukk')
    await page.press('Administrer')
    expect([place().value, locked()]).toEqual(['EL5', true])

    answer()
    await until(() => !locked())
    expect(place().value).toBe('EL6')

    await page.typeIn(place(), 'EL7')
    await page.press('Lagre')
    await until(async () => (await savedPlace()) === 'EL7')

    // Another's save in between is still told.
    await until(() => page.all('BUTTON').some(button => textOf(button) === 'Lagre'))
    await page.typeIn(place(), 'EL8')
    await eventOperations.saveSetup.internalCall({ params: { id }, data: { location: 'R1' } })
    await page.press('Lagre')
    await until(() => !locked())
    expect(page.text()).toContain('Du har ulagrede endringer.')
    expect(await savedPlace()).toBe('R1')
}, 15_000)

function place() {
    const input = page.all('INPUT').find(node => propsOf(node).name === 'location')
    if (!input) throw new Error('No input for the place.')
    return input
}

function locked() {
    return propsOf(page.all('FORM')[0]).inert === true
}

async function savedPlace() {
    return (await prisma.event.findUniqueOrThrow({ where: { id } })).location
}

async function until(reached: () => boolean | Promise<boolean>) {
    for (let tries = 0; tries < 200; tries++) {
        if (await reached()) return
        await act(() => new Promise(resolve => setTimeout(resolve, 20)))
    }
    throw new Error('Not reached.')
}

type Shows = { first: PropTypes, Shown: (setup: PropTypes) => ReactNode }

/** Reads what it shows again at a refresh, and shows the old until the new is there, as Next's router does. */
function Page({ read, ...shows }: Shows & { read: () => Promise<PropTypes> }) {
    const [coming, setComing] = useState<Promise<PropTypes>>()
    mockRouter.refresh.mockImplementation(() => setComing(read()))
    return <Suspense><ShownOnce coming={coming} {...shows} /></Suspense>
}

function ShownOnce({ coming, first, Shown }: Shows & { coming: Promise<PropTypes> | undefined }) {
    return <Shown {...(coming ? use(coming) : first)} />
}
