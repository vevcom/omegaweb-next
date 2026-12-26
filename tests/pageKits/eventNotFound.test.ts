import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { eventOperations } from '@/services/events/operations'
import { userOperations } from '@/services/users/operations'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { companyPresentationPages } from '@/app/(careers)/career/company-presentations/config'
import { speedInterviewPages } from '@/app/(careers)/career/speed-interviews/config'
import { testSession } from 'tests/utils'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { EventPages } from '@/pageKits/events/config'
import type { SearchParams } from '@/app/ServerPage'

// There is no request to read the domain from. The pages are imported after the mocks, since an import at the
// top is run before them.
jest.mock('../../src/app/domainContextOfRequest', () => ({ redirectToServingDomain: () => undefined }))
jest.mock('../../src/app/sharingMetadata', () => ({
    metadataOfPage: ({ title }: { title: string }) => ({ title }),
}))
const loading = Promise.all([
    import('@/pageKits/events/pages/EventPage'),
    import('@/pageKits/events/pages/EventAttendancePage'),
    import('@/app/ServerPage'),
])

const NAME = 'Bare et arrangement'
const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404'

let props: { params: Promise<{ nameAndId: string }>, searchParams: Promise<SearchParams> }

beforeAll(async () => {
    const user = await userOperations.create.internalCall({
        data: {
            email: 'eventnotfound@omega.ntnu.no',
            firstname: 'Test',
            lastname: 'Testesen',
            username: 'eventnotfound',
            emailVerified: new Date().toISOString(),
        },
    })
    jest.spyOn(RenderCacheServerSession, 'fromNextAuth').mockResolvedValue(testSession({
        user: { ...user, acceptedTerms: new Date() },
        permissions: ['EVENT_ADMIN'],
    }))

    const event = await eventOperations.create.internalCall({
        params: {},
        data: { kind: 'ORDINARY', name: NAME, visibilityAdminRequirements: [{ conditions: [] }] },
    })
    props = { params: Promise.resolve({ nameAndId: `x-${event.id}` }), searchParams: Promise.resolve({}) }
})

describe('an event under pages that do not show its kind', () => {
    test('is not found', async () => {
        const [{ eventPage }, , { serverPage }] = await loading
        const titleUnder = (pages: EventPages) => serverPage(eventPage(pages)).generateMetadata(props)

        await expect(titleUnder(omegaEventPages)).resolves.toEqual({ title: NAME })
        await expect(titleUnder(companyPresentationPages)).rejects.toThrow(NOT_FOUND)
        await expect(titleUnder(speedInterviewPages)).rejects.toThrow(NOT_FOUND)
    })

    test('has no attendance page', async () => {
        const [, { eventAttendancePage }, { serverPage }] = await loading
        const titleUnder = (pages: EventPages) => serverPage(eventAttendancePage(pages)).generateMetadata(props)

        await expect(titleUnder(omegaEventPages)).resolves.toEqual({ title: `Oppmøte for ${NAME}` })
        await expect(titleUnder(companyPresentationPages)).rejects.toThrow(NOT_FOUND)
        await expect(titleUnder(speedInterviewPages)).rejects.toThrow(NOT_FOUND)
    })
})
