import 'tests/app/siteRouter'
import 'tests/app/requestHeaders'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { Session } from '@/auth/session/Session'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { eventOperations } from '@/services/events/operations'
import { userOperations } from '@/services/users/operations'
import { createAdministrators } from 'tests/eventSetup'
import { testSession } from 'tests/utils'
import { beforeAll, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'
import type { RegistrationEligibility } from '@/components/Event/RegistrationUI'

const mockRequest: { session: AnySession } = { session: Session.empty() }

// The session is the test's, and of the registration only what the page says of the number is rendered. The page is
// imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockRequest.session }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('omega.ntnu.no', '/events'),
}))
jest.mock('../../src/app/_components/Event/RegistrationUI', () => ({
    __esModule: true,
    default: ({ eligibility }: { eligibility: RegistrationEligibility }) => <i>{String(eligibility.phoneNumberMissing)}</i>,
}))
const loading = Promise.all([
    import('@/pageKits/events/pages/EventPage'),
    import('@/app/ServerPage'),
])

let requiring: number
let notRequiring: number
let withNumber: AnySession
let withoutNumber: AnySession

beforeAll(async () => {
    const visibilityAdminRequirements = await createAdministrators('phone-page')
    const eventThat = async (requiresPhoneNumber: boolean) => {
        const { id } = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'Arrangement',
                location: 'Lophtet',
                eventStart: new Date('2027-06-10T16:00:00Z'),
                eventEnd: new Date('2027-06-10T18:00:00Z'),
                canBeViewedBy: 'ALL',
                takesRegistration: true,
                places: 5,
                requiresPhoneNumber,
                visibilityAdminRequirements,
            },
        })
        await eventOperations.setPublished.internalCall({ params: { id }, data: { published: true } })
        return id
    }
    requiring = await eventThat(true)
    notRequiring = await eventThat(false)
    withNumber = await sessionOfUser('phonepagewith', '12345678')
    withoutNumber = await sessionOfUser('phonepagewithout', '')
})

test('the page says the number is missing to a user without one, on an event that requires it alone', async () => {
    await expect(saidMissing(requiring, withoutNumber)).resolves.toBe('true')
    await expect(saidMissing(requiring, withNumber)).resolves.toBe('false')
    await expect(saidMissing(notRequiring, withoutNumber)).resolves.toBe('false')
    await expect(saidMissing(requiring, Session.empty())).resolves.toBe('false')
})

async function sessionOfUser(username: string, mobile: string) {
    const user = await userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
    await userOperations.updateProfile.internalCall({ params: { username }, data: { mobile } })
    return testSession({ user: { ...user, acceptedTerms: new Date() } })
}

async function saidMissing(eventId: number, session: AnySession) {
    mockRequest.session = session
    const [{ eventPage }, { serverPage }] = await loading
    const rendered = await serverPage(eventPage(omegaEventPages)).page({
        params: Promise.resolve({ nameAndId: `arrangement-${eventId}` }),
        searchParams: Promise.resolve({}),
    })
    const { prelude } = await prerender(<PageTitleProvider>{rendered}</PageTitleProvider>)
    return /<i>(.*?)<\/i>/.exec(await new Response(prelude).text())?.[1]
}
