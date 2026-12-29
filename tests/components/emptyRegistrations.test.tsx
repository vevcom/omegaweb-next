import { changeEventSetup, createAdministrators } from 'tests/eventSetup'
import { mountedInFakeDocument } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { readEventAccess } from '@/services/events/access'
import { eventOperations } from '@/services/events/operations'
import { prisma } from '@/prisma-pn-client-instance'
import { expect, jest, test } from '@jest/globals'

const HOUR = 60 * 60 * 1000
const mockSession = { loading: false, session: testSession({ permissions: ['EVENT_ADMIN'] }) }

// The session and the router are read from providers a page has. The component is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({ refresh: jest.fn() }) }))
const loading = import('@/components/Event/RegistrationsList')

test('an event with several variants and no one in any says so for the registered and for the waiting list', async () => {
    const { default: RegistrationsList } = await loading
    const eventId = await eventWithTwoVariants()
    const event = await eventOperations.read.internalCall({ params: { id: eventId } })
    const access = await readEventAccess.internalCall({ prisma, params: { id: eventId } })
    const list = (eventHasStarted: boolean) => <RegistrationsList
        event={event}
        access={access}
        canReadDetailed={false}
        userId={1}
        eventHasStarted={eventHasStarted}
        notAttended={null}
        openDeregistrations={0}
        slotBoards={{}}
    />

    const page = await mountedInFakeDocument(list(false))
    expect(page.text()).toMatch(/^Påmeldte.*Ingen er påmeldt ennå\.VentelisteIngen på ventelisten\.$/)

    await page.render(list(true))
    expect(page.text()).toMatch(/^Påmeldte.*Ingen er påmeldt\.VentelisteIngen på ventelisten\.$/)
    await page.unmount()
})

async function eventWithTwoVariants() {
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Tom fest',
            eventStart: new Date(Date.now() + 48 * HOUR),
            eventEnd: new Date(Date.now() + 50 * HOUR),
            takesRegistration: true,
            places: 1,
            waitingList: true,
            registrationStart: new Date(Date.now() - HOUR),
            registrationEnd: new Date(Date.now() + 24 * HOUR),
            visibilityAdminRequirements: await createAdministrators('empty-registrations'),
        },
    })
    await changeEventSetup(id, variants => {
        const [first] = variants
        variants.push({
            ...first,
            id: undefined,
            name: 'Uten mat',
            quotas: first.quotas.map(quota => ({ ...quota, id: undefined })),
        })
    })
    return id
}
