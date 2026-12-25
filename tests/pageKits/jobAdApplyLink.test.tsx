import 'tests/app/siteRouter'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { DomainContext } from '@/lib/sites/context'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/career/job-ads')
let mockSession: AnySession = Session.empty()

// As in jobAdDeadline.test.tsx: no request to read the domain and the session from, and no providers a page has.
jest.mock('../../src/app/domainContextOfRequest', () => ({ redirectToServingDomain: () => undefined }))
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSession) },
}))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = import('@/app/(careers)/career/job-ads/[nameAndId]/page')

const visitor: Permission[] = ['JOBAD_USE']
const editor: Permission[] = ['JOBAD_USE', 'JOBAD_ADMIN']
const link = 'https://jobb.example.com/stilling'

let companyId: number

beforeAll(async () => {
    companyId = (await prisma.company.create({ data: { name: 'Lenke AS', description: '' } })).id
})

/** The apply button as the page shows it: its tag with what it holds, or nothing. */
async function buttonOf({ url, archived = false, permissions }: {
    url?: string,
    archived?: boolean,
    permissions: Permission[],
}) {
    const { default: JobAdPage } = await loading
    const { id, applyLinkId } = await jobAdOperations.create.internalCall({
        data: { articleName: 'Fyrvokter', companyId, description: '', type: 'FULL_TIME', deadlineKind: 'ROLLING' },
    })
    if (url) {
        await jobAdOperations.updateApplyLink.internalCall({
            implementationParams: { jobAdId: id },
            params: { linkId: applyLinkId },
            data: { url },
        })
    }
    if (archived) await jobAdOperations.update.internalCall({ params: { id }, data: { archived } })

    mockSession = Session.fromJsObject({ user: null, permissions, memberships: [] })
    const { prelude } = await prerender(<PageTitleProvider>{await JobAdPage({
        params: Promise.resolve({ nameAndId: `fyrvokter-${id}` }),
        searchParams: Promise.resolve({}),
    })}</PageTitleProvider>)
    return /<(?:a|span)\b[^>]*>\s*Søk på stillingen/.exec(await new Response(prelude).text())?.[0]
}

describe('the apply button', () => {
    test('is the link, in a new tab, for whoever may read the ad', async () => {
        for (const permissions of [visitor, editor]) {
            const button = await buttonOf({ url: link, permissions })
            expect(button).toMatch(/^<a /)
            expect(button).toContain(`href="${link}"`)
            expect(button).toContain('target="_blank"')
            expect(button).toContain('rel="noopener nofollow"')
        }
    })

    test.each([
        { name: 'has no address', ad: {} },
        { name: 'is archived', ad: { url: link, archived: true } },
    ])('is dead for an editor and not there for a visitor when the ad $name', async ({ ad }) => {
        expect(await buttonOf({ ...ad, permissions: visitor })).toBeUndefined()
        expect(await buttonOf({ ...ad, permissions: editor })).toMatch(/^<span aria-disabled="true"/)
    })
})
