import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { displaySlot } from '@/services/events/slots/display'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

const mockSession = { loading: false, session: testSession({ permissions: ['EVENT_ADMIN'] }) }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/events')

// The session, the router and the domain are read from providers a page has, and the list of users reads its first
// page. The form is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../src/app/_components/User/UserList/UserList', () => ({ __esModule: true, default: () => null }))
const loading = import('@/components/Event/ManualRegistrationForm')

const slot = (id: number, hour: number) => ({
    id,
    start: new Date(Date.UTC(2100, 0, 20, hour)),
    end: new Date(Date.UTC(2100, 0, 20, hour, 30)),
})
const taken = slot(1, 10)
const free = slot(2, 11)

test('whoever registers others is offered the slots no one holds', async () => {
    const { default: ManualRegistrationForm } = await loading
    const html = renderToStaticMarkup(<ManualRegistrationForm
        eventId={1}
        variants={[{ id: 1, name: 'Intervju', quotas: [] }]}
        slotBoards={{ 1: {
            slots: [
                { ...taken, holder: { registrationId: 1, name: 'Test Testesen', paid: false } },
                { ...free, holder: null },
            ],
            withoutSlot: [],
        } }}
        access={{
            companyId: null,
            creatorId: null,
            published: true,
            canBeViewedBy: 'ALL',
            adminVisibility: { requirements: [] },
            quotaVisibilities: [],
        }}
    />)

    expect(html).toContain(displaySlot(free))
    expect(html).not.toContain(displaySlot(taken))
})
