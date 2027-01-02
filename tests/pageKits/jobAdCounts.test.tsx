import 'tests/app/siteRouter'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { DomainContext } from '@/lib/sites/context'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { testSession } from 'tests/utils'
import { beforeAll, beforeEach, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'

const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/career/job-ads')
let mockSession: AnySession = Session.empty()
const mockOpened = jest.fn<(props: unknown) => null>()
const mockFollowed = jest.fn<(props: unknown) => null>()

// As in jobAdApplyLink.test.tsx, and the two that count, for what the page hands them.
jest.mock('../../src/app/domainContextOfRequest', () => ({ redirectToServingDomain: () => undefined }))
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSession) },
}))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../src/app/_components/JobAds/CountOpenedJobAd', () => ({
    __esModule: true,
    default: (props: unknown) => mockOpened(props),
}))
jest.mock('../../src/app/_components/Cms/CmsLink/FollowedCmsLink', () => ({
    __esModule: true,
    default: (props: unknown) => mockFollowed(props),
}))
const loading = Promise.all([
    import('@/app/(careers)/career/job-ads/[nameAndId]/page'),
    import('@/capabilities/careers/jobAds/clientCapabilities'),
])

let companyId: number

beforeAll(async () => {
    companyId = (await prisma.company.create({ data: { name: 'Telle AS', description: '' } })).id
})
beforeEach(() => {
    mockOpened.mockReset().mockReturnValue(null)
    mockFollowed.mockReset().mockReturnValue(null)
})

async function renderAd({ archived }: { archived: boolean }) {
    const [{ default: JobAdPage }] = await loading
    const { id, applyLinkId } = await jobAdOperations.create.internalCall({
        data: { articleName: 'Fyrvokter', companyId, description: '', type: 'FULL_TIME', deadlineKind: 'ROLLING' },
    })
    await jobAdOperations.updateApplyLink.internalCall({
        implementationParams: { jobAdId: id },
        params: { linkId: applyLinkId },
        data: { url: 'https://jobb.example.com/stilling' },
    })
    await jobAdOperations.update.internalCall({ params: { id }, data: { archived } })

    mockSession = testSession({ permissions: ['JOBAD_USE'] })
    const { prelude } = await prerender(<PageTitleProvider>{await JobAdPage({
        params: Promise.resolve({ nameAndId: `fyrvokter-${id}` }),
        searchParams: Promise.resolve({}),
    })}</PageTitleProvider>)
    expect(await new Response(prelude).text()).toContain('Fyrvokter')
    return { id, applyLinkId }
}

test('the page of an active ad counts that it is opened and the presses of its apply link', async () => {
    const { id, applyLinkId } = await renderAd({ archived: false })
    const [, { jobAdClientCapabilities }] = await loading
    expect(mockOpened).toHaveBeenCalledWith({ jobAdId: id, companyId })
    expect(mockFollowed).toHaveBeenCalledWith(expect.objectContaining({
        linkId: applyLinkId,
        capability: ClientCapabilities.bind(ClientCapabilities.under(jobAdClientCapabilities, 'followApplyLink'), {
            implementationParams: { jobAdId: id },
            authorizerData: { companyId },
        }),
    }))
})

test('the page of an ad that is not active counts nothing', async () => {
    await renderAd({ archived: true })
    expect(mockOpened).not.toHaveBeenCalled()
    expect(mockFollowed).not.toHaveBeenCalled()
})
