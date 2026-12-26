import { Session } from '@/auth/session/Session'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { DomainContext } from '@/lib/sites/context'
import { testSession } from 'tests/utils'
import { beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

type LinkProps = {
    href: string,
    children?: ReactNode,
    onClick?: () => unknown,
    onAuxClick?: (event: { button: number }) => unknown,
}

const mockFollow = jest.fn<(...args: unknown[]) => Promise<unknown>>()
const mockReader = testSession({ permissions: ['JOBAD_USE'] })
let mockSession = mockReader
let mockLinks: LinkProps[] = []

// There is no document to press a link in, so the props of the link are taken as it is rendered, for the test to
// press as the browser would. What is tested is imported after the mocks.
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: (props: LinkProps) => {
        mockLinks.push(props)
        return null
    },
}))
jest.mock('../../src/app/_capabilities/careers/jobAds/actions', () => ({
    followJobAdApplyLinkAction: (...args: unknown[]) => mockFollow(...args),
}))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('localhost', '/'),
}))
const loading = Promise.all([
    import('@/components/Cms/CmsLink/CmsLink'),
    import('@/capabilities/careers/jobAds/clientCapabilities'),
])

const cmsLink = {
    id: 7,
    name: 'lenke',
    text: 'Søk på stillingen',
    url: 'https://jobb.example.com',
    special: null,
    articleSectionId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
}

beforeEach(() => {
    mockFollow.mockReset().mockResolvedValue({ success: true, data: undefined })
    mockSession = mockReader
    mockLinks = []
})

async function renderedLink({ withFollow }: { withFollow: boolean }) {
    const [{ default: CmsLink }, { jobAdClientCapabilities }] = await loading
    const implementationParams = { jobAdId: 3 }
    renderToStaticMarkup(<CmsLink
        cmsLink={cmsLink}
        capability={ClientCapabilities.bind(
            ClientCapabilities.under(jobAdClientCapabilities, 'updateApplyLink'), { implementationParams },
        )}
        follow={withFollow ? ClientCapabilities.bind(
            ClientCapabilities.under(jobAdClientCapabilities, 'followApplyLink'),
            { implementationParams, authorizerData: { companyId: 1 } },
        ) : undefined}
    />)
    expect(mockLinks).toHaveLength(1)
    return mockLinks[0]
}

describe('a link whose owner is told of its presses', () => {
    test('calls the capability on a click, also one with Ctrl, and on a middle click, and on no other button', async () => {
        const link = await renderedLink({ withFollow: true })
        expect(mockFollow).not.toHaveBeenCalled()
        link.onClick?.()
        expect(mockFollow.mock.calls).toEqual([[{ implementationParams: { jobAdId: 3 } }, { params: { linkId: 7 } }]])
        link.onAuxClick?.({ button: 1 })
        expect(mockFollow).toHaveBeenCalledTimes(2)
        link.onAuxClick?.({ button: 2 })
        expect(mockFollow).toHaveBeenCalledTimes(2)
    })

    test('is followed without waiting for the call, also one that fails', async () => {
        const link = await renderedLink({ withFollow: true })
        expect(link.href).toBe(cmsLink.url)
        mockFollow.mockReturnValueOnce(new Promise(() => undefined))
        expect(link.onClick?.()).toBeUndefined()
        mockFollow.mockRejectedValueOnce(new Error('Failed to fetch'))
        expect(link.onClick?.()).toBeUndefined()
        expect(mockFollow).toHaveBeenCalledTimes(2)
    })

    test('calls nothing for one who may not follow it', async () => {
        mockSession = Session.empty()
        const link = await renderedLink({ withFollow: true })
        link.onClick?.()
        expect(mockFollow).not.toHaveBeenCalled()
    })
})

test('a link whose owner gives no such capability is the link it was', async () => {
    const link = await renderedLink({ withFollow: false })
    expect(link.href).toBe(cmsLink.url)
    expect(link.onClick).toBeUndefined()
    expect(link.onAuxClick).toBeUndefined()
})
