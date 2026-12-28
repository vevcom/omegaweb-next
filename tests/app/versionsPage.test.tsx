import './siteRouter'
import './requestHeaders'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { Session } from '@/auth/session/Session'
import { versionsOperations } from '@/services/versions/operations'
import { afterAll, beforeAll, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// The session of the browser and the page it is on are read from what a page has around it, so each is given by a
// mock. The page is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: Session.empty() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('omega.ntnu.no', '/versions'),
}))
const loading = import('@/app/(omegaweb)/versions/page')

const repositoryUrl = 'https://github.com/vevcom/omegaweb-next'

let directory: string

beforeAll(async () => {
    directory = mkdtempSync(join(tmpdir(), 'versions-'))
    process.env.VERSIONS_DIR = directory
    await versionsOperations.internal.bake.internalCall({
        params: { directory },
        data: {
            repositoryUrl,
            currentTag: 'v25.0.0',
            releases: Array.from({ length: 25 }, (_, index) => ({
                tag_name: `v${index + 1}.0.0`,
                name: null,
                body: `Notes of ${index + 1}`,
                draft: false,
                prerelease: false,
                published_at: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
            })),
        },
    })
})

afterAll(() => {
    rmSync(directory, { recursive: true, force: true })
})

test('the page starts with the newest versions, the current one where the link of the footer finds it', async () => {
    const shown = await versionsPage()

    expect(shown.match(/<section id="[^"]+"/g))
        .toEqual(Array.from({ length: 20 }, (_, index) => `<section id="v${25 - index}.0.0"`))
    expect(shown).toContain('Notes of 6')
    expect(shown).not.toContain('Notes of 5<')
})

test('the page links to the repository, and stands without the link where no versions are baked', async () => {
    const link = `href="${repositoryUrl}"`
    expect(await versionsPage()).toContain(link)

    process.env.VERSIONS_DIR = join(directory, 'missing')
    try {
        const shown = await versionsPage()
        expect(shown).toContain('Det er ingen versjoner å vise.')
        expect(shown).not.toContain(link)
    } finally {
        process.env.VERSIONS_DIR = directory
    }
})

async function versionsPage() {
    const { default: page } = await loading
    const rendered = await page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
    const { prelude } = await prerender(<PageTitleProvider>{rendered}</PageTitleProvider>)
    return new Response(prelude).text()
}
