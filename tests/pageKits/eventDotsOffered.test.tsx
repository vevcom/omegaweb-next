import 'tests/app/siteRouter'
import 'tests/app/requestHeaders'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { Session } from '@/auth/session/Session'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { userOperations } from '@/services/users/operations'
import { createAdministrators } from 'tests/eventSetup'
import { testSession } from 'tests/utils'
import { beforeAll, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'
import type { EventRegistrationNotAttended } from '@/services/events/registration/types'

const mockRequest: { session: AnySession } = { session: Session.empty() }

// The session is the test's, and of the page only what it hands the list of registrations about dots for not
// showing up is rendered. The page is imported after the mocks.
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
jest.mock('../../src/app/_components/Event/RegistrationUI', () => ({ __esModule: true, default: () => null }))
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({ __esModule: true, default: () => null }))
jest.mock('../../src/app/_components/Event/RegistrationsList', () => ({
    __esModule: true,
    default: ({ eventHasStarted, notAttended }: {
        eventHasStarted: boolean,
        notAttended: EventRegistrationNotAttended[] | null,
    }) => <samp>{`${eventHasStarted ? 'started' : 'not started'}, ${notAttended ? notAttended.length : 'no'} listed`}</samp>,
}))
const loading = Promise.all([
    import('@/pageKits/events/pages/EventPage'),
    import('@/app/ServerPage'),
])

const HOUR = 60 * 60 * 1000
let eventId: number

beforeAll(async () => {
    const [administrator, registrant] = await Promise.all(['dotspageadmin', 'dotspageabsent'].map(username =>
        userOperations.create.internalCall({
            data: {
                email: `${username}@omega.ntnu.no`,
                firstname: 'Test',
                lastname: 'Testesen',
                username,
                emailVerified: new Date().toISOString(),
            },
        })
    ))
    mockRequest.session = testSession({
        user: { ...administrator, acceptedTerms: new Date() },
        permissions: ['EVENT_ADMIN'],
    })
    const event = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Arrangement',
            location: 'Lophtet',
            eventStart: new Date(Date.now() + HOUR),
            eventEnd: new Date(Date.now() + 2 * HOUR),
            canBeViewedBy: 'ALL',
            takesRegistration: true,
            places: 5,
            registrationStart: new Date(Date.now() - HOUR),
            registrationEnd: new Date(Date.now() + HOUR),
            tagIds: [],
            visibilityAdminRequirements: await createAdministrators('dots-page'),
        },
    })
    eventId = event.id
    await eventOperations.setPublished.internalCall({ params: { id: eventId }, data: { published: true } })
    await eventRegistrationOperations.create.internalCall({ params: { eventId, userId: registrant.id } })
})

test('the page offers dots for not showing up from the start, and lists who did not once the event is over', async () => {
    await expect(handedToTheList(HOUR, 2 * HOUR)).resolves.toBe('not started, no listed')
    await expect(handedToTheList(-HOUR, HOUR)).resolves.toBe('started, no listed')
    await expect(handedToTheList(-2 * HOUR, -HOUR)).resolves.toBe('started, 1 listed')
})

test('an event with no time set has not started, also once its one instant is past', async () => {
    await expect(handedToTheList(-HOUR, -HOUR)).resolves.toBe('not started, no listed')
})

/** What the page hands the list for an event that starts and ends this long from now, as time would have moved it. */
async function handedToTheList(startsIn: number, endsIn: number) {
    const now = Date.now()
    await prisma.event.update({
        where: { id: eventId },
        data: { eventStart: new Date(now + startsIn), eventEnd: new Date(now + endsIn) },
    })
    const [{ eventPage }, { serverPage }] = await loading
    const rendered = await serverPage(eventPage(omegaEventPages)).page({
        params: Promise.resolve({ nameAndId: `arrangement-${eventId}` }),
        searchParams: Promise.resolve({}),
    })
    const { prelude } = await prerender(<PageTitleProvider>{rendered}</PageTitleProvider>)
    return /<samp>(.*?)<\/samp>/.exec(await new Response(prelude).text())?.[1]
}
