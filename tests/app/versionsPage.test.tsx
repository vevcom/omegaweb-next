import './siteRouter'
import './requestHeaders'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { Session } from '@/auth/session/Session'
import { versionsOperations } from '@/services/versions/operations'
import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { afterAll, beforeAll, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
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
jest.mock('react-intersection-observer', () => ({ useInView: () => [() => undefined, false] }))
const loading = import('@/app/(omegaweb)/versions/page')
const loadingList = Promise.all([
    import('@/app/(omegaweb)/versions/VersionList'),
    import('@/contexts/paging/VersionPaging'),
    import('@/components/Paging/Paging'),
])

const repositoryUrl = 'https://github.com/vevcom/omegaweb-next'
const startPage = { pageSize: 20, page: 1 }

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

describe('a link to a version', () => {
    test('beyond the first page reads on until the version is there, and scrolls to it', async () => {
        const { sections, scrolledTo } = await openedAt('#v4.0.0')
        expect(sections).toEqual(['v5.0.0', 'v4.0.0', 'v3.0.0', 'v2.0.0', 'v1.0.0'])
        expect(scrolledTo).toEqual(['v4.0.0'])
    })

    test('beyond the first page does not move a reader who has scrolled meanwhile', async () => {
        const { sections, scrolledTo } = await openedAt('#v4.0.0', { readerScrolls: true })
        expect(sections).toContain('v4.0.0')
        expect(scrolledTo).toEqual([])
    })

    test('on the first page reads no more, and leaves the scrolling to the browser', async () => {
        expect(await openedAt('#v6.0.0')).toEqual({ sections: [], scrolledTo: [] })
    })
})

async function versionsPage() {
    const { default: page } = await loading
    const rendered = await page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
    const { prelude } = await prerender(<PageTitleProvider>{rendered}</PageTitleProvider>)
    return new Response(prelude).text()
}

/** The versions the list has read beyond those the server rendered, and those it has scrolled to. */
async function openedAt(hash: string, { readerScrolls = false } = {}) {
    const [{ default: VersionList }, { VersionPaging }, { Paging }] = await loadingList
    const page = await mountedInFakeDocument(null)
    const scrolledTo: string[] = []
    Object.assign(window, {
        location: { hash },
        addEventListener: (name: string, listener: () => void) => {
            if (readerScrolls && name === 'wheel') listener()
        },
    })
    Object.assign(document, {
        getElementById: (id: string) => (sectionIds().includes(id) ? { scrollIntoView: () => scrolledTo.push(id) } : null),
    })
    const serverRenderedData = await versionsOperations.readPage({
        session: Session.empty(),
        params: { paging: { page: { pageSize: 20, page: 0, cursor: null }, details: undefined } },
    })
    await page.render(
        <Paging.Provider
            paging={VersionPaging}
            startPage={startPage}
            details={undefined}
            serverRenderedData={serverRenderedData}
        >
            <VersionList serverRendered={null} />
        </Paging.Provider>
    )
    for (let round = 0; round < 100 && page.text().includes('Laster inn flere...'); round++) {
        await act(() => new Promise(resolve => setTimeout(resolve, 20)))
    }
    const sections = sectionIds()
    await page.unmount()
    return { sections, scrolledTo }

    function sectionIds() {
        return page.all('SECTION').map(section => propsOf(section).id)
    }
}
