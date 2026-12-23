import './siteRouter'
import './requestHeaders'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { Session } from '@/auth/session/Session'
import { companyServerCapabilities } from '@/capabilities/careers/companies/serverCapabilities'
import { ServiceError } from '@/services/error'
import { versionsServerCapabilities } from '@/capabilities/versions/serverCapabilities'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'

// The session of the browser and the page it is on are read from what a page has around it, so each is given by a
// mock. The page is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: Session.empty() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('omega.ntnu.no', '/'),
}))
const loading = import('@/app/(omegaweb)/(frontpage)/page')
let page: Awaited<typeof loading>['default']

const sponsor = 'Kongsberg'
const versionHref = '/versions#v9.9.9'
const repositoryUrl = 'https://github.com/vevcom/omegaweb-next'

beforeAll(async () => {
    page = (await loading).default
})

beforeEach(() => {
    jest.spyOn(companyServerCapabilities, 'readSponsors')
        .mockResolvedValue([{ id: 1, name: sponsor, website: null, sponsorTier: 'MAIN', logoImage: null }])
    jest.spyOn(versionsServerCapabilities, 'readCurrent')
        .mockResolvedValue({ version: 'v9.9.9', name: 'v9.9.9', releasedAt: new Date() })
    jest.spyOn(versionsServerCapabilities, 'readRepositoryUrl').mockResolvedValue(repositoryUrl)
})

afterEach(() => {
    jest.restoreAllMocks()
})

describe('the footer of the frontpage', () => {
    test('shows the sponsors, the version and the repository the page has read', async () => {
        const shown = await frontpage()

        expect(shown).toContain(sponsor)
        expect(shown).toContain(versionHref)
        expect(shown).toContain(repositoryUrl)
    })

    test.each([
        ['the sponsors', () => jest.spyOn(companyServerCapabilities, 'readSponsors'), sponsor],
        ['the version', () => jest.spyOn(versionsServerCapabilities, 'readCurrent'), versionHref],
        ['the repository', () => jest.spyOn(versionsServerCapabilities, 'readRepositoryUrl'), repositoryUrl],
    ])('stands without %s when that read fails, and so does the page', async (_, read, missing) => {
        read().mockRejectedValue(new ServiceError('SERVER ERROR', 'Databasen svarte ikke'))

        const shown = await frontpage()

        expect(shown).toContain('For bedrifter')
        expect(shown).not.toContain(missing)
        for (const other of [sponsor, versionHref, repositoryUrl].filter(part => part !== missing)) {
            expect(shown).toContain(other)
        }
    })
})

async function frontpage() {
    const rendered = await page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
    const { prelude } = await prerender(<PageTitleProvider>{rendered}</PageTitleProvider>)
    return new Response(prelude).text()
}
