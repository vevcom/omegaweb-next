import {
    docsHtmlMaxLength,
    docsIndexMaxLength,
    docsMaxDepth,
    docsTimeoutMs,
    docsTreeTimeoutMs,
} from '@/services/docs/constants'
import { docsLib } from '@/services/docs/lib'
import { docsHtml } from '@/services/docs/docsHtml'
import { docsOperations } from '@/services/docs/operations'
import { Session } from '@/auth/session/Session'
import logger from '@/lib/logger'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { DocsNode, DocsPath } from '@/services/docs/types'

const files: Record<string, string> = {
    '/developers/omegaweb/index.md': '# Omegaweb\n',
    '/developers/omegaweb/zebra.md': '# A `first` page\n\nText\n',
    '/developers/omegaweb/architecture/index.md': '# Layout\n',
    '/developers/omegaweb/architecture/chat.md': '# Chat\n',
    '/developers/omegaweb/no-index/only.md': '# Only\n',
    '/developers/omegaweb/Not A Page.md': 'no title',
    '/developers/omegaweb/picture.png': '',
    '/users/omegaweb/index.md': '# Omegaweb\n',
}

const session = Session.empty()

let served: Record<string, string>
/** The addresses the server fails to answer, each with how. */
let failing: Record<string, 'status' | 'redirect' | 'silence'>
let requested: string[]
let logged: string[]

beforeEach(() => {
    process.env.DOCS_URL = 'http://docs.test/'
    served = { ...files }
    failing = {}
    requested = []
    logged = []
    jest.spyOn(logger, 'error').mockImplementation(message => {
        logged.push(typeof message === 'string' ? message : '')
        return logger
    })
    jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        const url = input instanceof Request ? input.url : input.toString()
        const address = url.replace('http://docs.test', '')
        requested.push(address)
        const body = served[address] ?? listing(address)
        if (init?.signal?.aborted) return Promise.reject(new Error('aborted'))
        switch (failing[address]) {
            case 'status':
                return Promise.resolve(new Response(body, { status: 500 }))
            case 'redirect':
                // As fetch does, which follows to an answer unless it is told not to.
                if (init?.redirect === 'error') return Promise.reject(new TypeError('unexpected redirect'))
                break
            case 'silence':
                return new Promise((_, reject) => {
                    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
                })
            default:
        }
        return Promise.resolve(new Response(body, { status: body === null ? 404 : 200 }))
    })
})

afterEach(() => {
    jest.restoreAllMocks()
})

describe('the tree', () => {
    test('has the titles of the pages, in their order, with a folder and its index as one', async () => {
        expect(outline(await readTree())).toEqual(['Utviklere', [
            ['Omegaweb', [
                ['A first page', []],
                ['Layout', [['Chat', []]]],
                ['no-index', [['Only', []]]],
            ]],
        ]])
    })

    test('orders what is in a folder by the first link to each in its index, and the rest after by title', async () => {
        served['/developers/omegaweb/index.md'] = [
            '# Omegaweb',
            'No link to a child: `[in code](zebra.md)`, [Only](no-index/only.md) and [a site](https://example.com).',
            '- **[The folder](./architecture/index.md#layout)**',
            '- [The first by title](zebra.md), which follows [the folder](architecture/index.md)',
        ].join('\n\n')
        expect(outlineOfSource(await readTree())).toEqual([
            ['Layout', [['Chat', []]]],
            ['A first page', []],
            ['no-index', [['Only', []]]],
        ])
    })

    test('gives a page its html, and a folder without an index none', async () => {
        expect((await read('developers', 'omegaweb', 'zebra')).html).toContain('Text')
        expect((await read('developers', 'omegaweb', 'architecture')).html).toContain('Layout')
        expect(await read('developers', 'omegaweb', 'no-index')).toMatchObject({ html: null, node: { title: 'no-index' } })
    })
})

describe('a path that is no page', () => {
    test.each([
        [['admin']],
        [[]],
        [['developers', '..', 'users']],
        [['developers', '..%2Fusers']],
        [['developers', 'omegaweb/zebra']],
        [['developers', 'omegaweb', 'zebra.md']],
        [['developers', 'omegaweb', 'Zebra']],
        [['developers', 'omegaweb', '']],
        [['developers', 'omegaweb', 'zebra\n']],
    ])('%j is refused with nothing asked of the server', async path => {
        await expect(docsOperations.read({ session, params: { path } })).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
        expect(requested).toEqual([])
    })

    test.each([[['missing']], [['index']], [['zebra', 'below']]])('%j below a source is not found', async names => {
        await expect(read('developers', 'omegaweb', ...names)).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
    })

    test('is every path without a docs server', async () => {
        for (const url of [undefined, '']) {
            if (url === undefined) Reflect.deleteProperty(process.env, 'DOCS_URL')
            else process.env.DOCS_URL = url
            await expect(read('developers')).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
            await expect(readTree()).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
            await expect(readMarkdown('omegaweb', 'users', 'index.md')).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
            await expect(readList()).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
            await expect(docsOperations.checkExist({ session })).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
        }
        expect(requested).toEqual([])
    })
})

test('that there are docs is known with nothing asked of the server', async () => {
    await docsOperations.checkExist({ session })
    expect(requested).toEqual([])
})

describe('a docs server that fails', () => {
    test('is a server error when it cannot be reached', async () => {
        jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))
        await expect(readTree()).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        await expect(read('developers')).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
    })

    test.each([
        ['no json', '<html>\n</html>', /^The docs fail at \/developers\/: .+$/],
        ['another form', '[{ "name": "omegaweb" }, { "name": "mail" }]', /Faults: 2, the first at "0\.type": Required$/],
    ])('is a server error, logged on one line, when the listing of the tab is %s', async (_, body, line) => {
        served['/developers/'] = body
        await expect(readTree()).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        expect(logged).toEqual([expect.stringMatching(line)])
    })

    test('is a server error of the page that is asked for, logged once', async () => {
        failing['/developers/omegaweb/zebra.md'] = 'status'
        await expect(read('developers', 'omegaweb', 'zebra')).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        expect(logged).toEqual([expect.stringContaining('/developers/omegaweb/zebra.md')])
        expect((await read('developers', 'omegaweb', 'architecture')).html).toContain('Layout')
    })

    test('is a server error of all below a folder it cannot list, and not a 404', async () => {
        failing['/developers/omegaweb/architecture/'] = 'status'
        for (const names of [['architecture'], ['architecture', 'chat']]) {
            await expect(read('developers', 'omegaweb', ...names)).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        }
        await expect(read('developers', 'omegaweb', 'missing')).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
    })
})

describe('one fault below a tab', () => {
    test('leaves a page without a title in the tree under its file name', async () => {
        served['/developers/omegaweb/zebra.md'] = '## No title\n'
        expect(outlineOfSource(await readTree())).toContainEqual(['zebra', []])
        expect(logged).toEqual([expect.stringContaining('/developers/omegaweb/zebra.md')])
        expect((await read('developers', 'omegaweb', 'zebra')).html).toContain('No title')
    })

    test('leaves a page that fails in the tree under its file name, and a folder under its own', async () => {
        failing['/developers/omegaweb/zebra.md'] = 'status'
        failing['/developers/omegaweb/architecture/index.md'] = 'status'
        expect(outlineOfSource(await readTree())).toEqual([
            ['architecture', [['Chat', []]]],
            ['no-index', [['Only', []]]],
            ['zebra', []],
        ])
        expect(logged).toHaveLength(2)
    })

    test('is neither a folder nor a file, which is ignored', async () => {
        served['/developers/omegaweb/no-index/'] = JSON.stringify([
            { name: 'broken.md', type: 'other' },
            { name: 'only.md', type: 'file' },
        ])
        expect(outlineOfSource(await readTree())).toContainEqual(['no-index', [['Only', []]]])
        expect(logged).toEqual([])
    })

    test.each(['/developers/omegaweb/architecture/', '/developers/omegaweb/zebra.md'])(
        'makes a tree without %s one that is not whole',
        async address => {
            expect((await readReading()).whole).toBe(true)
            failing[address] = 'status'
            expect((await readReading()).whole).toBe(false)
        },
    )

    test('leaves out a folder that cannot be listed', async () => {
        served['/developers/omegaweb/architecture/'] = 'no json'
        expect(outlineOfSource(await readTree())).toEqual([['A first page', []], ['no-index', [['Only', []]]]])
        expect(logged).toEqual([expect.stringContaining('/developers/omegaweb/architecture/')])
    })

    test('is a redirect, which is not followed', async () => {
        failing['/developers/omegaweb/architecture/'] = 'redirect'
        expect(outlineOfSource(await readTree())).not.toContainEqual(['Layout', expect.anything()])
        expect(logged).toEqual([expect.stringContaining('unexpected redirect')])
    })
})

describe('the limits of a reading', () => {
    beforeEach(() => {
        const timeout = AbortSignal.timeout.bind(AbortSignal)
        jest.spyOn(AbortSignal, 'timeout').mockImplementation(ms => timeout(ms / 50))
    })

    test('an answer that does not come is an error', async () => {
        failing['/developers/'] = 'silence'
        await expect(readTree()).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        failing = { '/developers/omegaweb/zebra.md': 'silence' }
        await expect(read('developers', 'omegaweb', 'zebra')).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
    })

    test('a listing that always holds a folder ends', async () => {
        jest.mocked(globalThis.fetch).mockImplementation(() => (
            Promise.resolve(new Response('[{ "name": "deeper", "type": "directory" }]'))
        ))
        const { tree, whole } = await readReading()
        let depth = 0
        for (let node = tree; node.children.length; node = node.children[0]) depth++
        expect(depth).toBe(docsMaxDepth)
        expect(whole).toBe(false)
        expect(logged).toEqual([expect.stringContaining(`more than ${docsMaxDepth} deep`)])
    })

    test('slow levels do not add up beyond the deadline, and what was read by then is shown', async () => {
        // Each answer is in time by itself, and all of them together are not.
        const answerMs = docsTimeoutMs / 50 * 0.6
        jest.mocked(globalThis.fetch).mockImplementation((_, init) => new Promise((resolve, reject) => {
            const answer = setTimeout(
                () => resolve(new Response('[{ "name": "deeper", "type": "directory" }]')),
                answerMs,
            )
            const abort = () => {
                clearTimeout(answer)
                reject(new Error('aborted'))
            }
            if (init?.signal?.aborted) abort()
            init?.signal?.addEventListener('abort', abort)
        }))
        const { tree, whole } = await readReading()
        let depth = 0
        for (let node = tree; node.children.length; node = node.children[0]) depth++
        expect(whole).toBe(false)
        expect(depth).toBeGreaterThan(0)
        expect(depth).toBeLessThanOrEqual(docsTreeTimeoutMs / 50 / answerMs)
    })

    test.each([
        ['long', 'word '.repeat(docsHtmlMaxLength / 5)],
        ['deeply nested', '[^a]: '.repeat(20_000)],
    ])('a page that is too %s is an error of that page alone', async (_, text) => {
        served['/developers/omegaweb/zebra.md'] = `# Zebra\n\n${text}`
        await expect(read('developers', 'omegaweb', 'zebra')).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        expect(logged).toEqual([expect.stringMatching(/zebra\.md: (The html would be longer|Maximum call stack)/)])
        expect(outlineOfSource(await readTree())).toContainEqual(['Zebra', []])
    })

    test.each([
        ['long', 'word '.repeat(docsIndexMaxLength / 5)],
        ['deeply nested', '> '.repeat(10_000)],
    ])('an index that is too %s leaves its folder with its title and ordered by title', async (_, text) => {
        served['/developers/omegaweb/index.md'] = `# The source\n\n[Only the order is lost](no-index/index.md)\n\n${text}`
        const { tree, whole } = await readReading()
        expect(outline(tree.children[0])).toEqual(['The source', [
            ['A first page', []],
            ['Layout', [['Chat', []]]],
            ['no-index', [['Only', []]]],
        ]])
        expect(whole).toBe(true)
        expect(logged).toEqual([
            expect.stringMatching(/omegaweb\/index\.md: its links cannot be read, (it is longer than|Maximum call stack)/),
        ])
    })
})

describe('the links of a page', () => {
    const page: DocsPath = ['developers', 'omegaweb', 'frontend', 'forms', 'index']

    test.each([
        ['saving.md', '/docs/developers/omegaweb/frontend/forms/saving'],
        ['./index.md', '/docs/developers/omegaweb/frontend/forms'],
        ['../../testing/index.md#writing-tests', '/docs/developers/omegaweb/testing#writing-tests'],
        ['../../index.md', '/docs/developers/omegaweb'],
        ['../../../users/index.md', '/docs/users/omegaweb'],
        ['#saving', '/docs/developers/omegaweb/frontend/forms#saving'],
        ['https://example.com/a.md', 'https://example.com/a.md'],
        ['mailto:vevcom@example.com', 'mailto:vevcom@example.com'],
    ])('%s leads to %s', async (link, href) => {
        expect(await docsHtml(`[text](${link})`, page)).toContain(`<a href="${href}">text</a>`)
    })

    test.each([
        '../../../../README.md',
        '../../../../../../../developers/index.md',
        '../../../admin/index.md',
        '../../../users.md',
        '/docs/developers/index.md',
        '//example.com/a.md',
        '../../../../src/services/error.ts',
        '../index.md?query',
        'Saving.md',
        'data:text/html,text',
    ])('%s is no link', async link => {
        expect(await docsHtml(`[text](${link})`, page)).toBe('\n<p><span>text</span></p>\n')
    })
})

// Each id is one lychee 0.24.2 accepts as the anchor of its heading.
test('headings have the ids the docs check accepts', async () => {
    const html = await docsHtml([
        '# Key concepts',
        '## `serverPage`: a *page* & more',
        '## Key concepts',
        '## Key concepts',
        '## Hvordan søke på ÆØÅ?',
        '## snake_case and-hyphen 2.0',
        '## The [link](https://example.com) of it',
    ].join('\n\n'), ['developers', 'omegaweb', 'index'])
    expect(html.match(/(?<=<h\d id=")[^"]*/g)).toEqual([
        'key-concepts',
        'serverpage-a-page--more',
        'key-concepts-1',
        'key-concepts-2',
        'hvordan-søke-på-æøå',
        'snake_case-and-hyphen-20',
        'the-link-of-it',
    ])
})

test('no two headings have the same id, and one without text for an id has none', async () => {
    const page: DocsPath = ['developers', 'omegaweb', 'index']
    const ids = async (markdown: string) => (await docsHtml(markdown, page)).match(/(?<= id=")[^"]*/g)
    expect(await ids('# a\n## a\n## a-1\n## a')).toEqual(['a', 'a-1', 'a-1-1', 'a-2'])
    expect(await ids('# a-1\n## a\n## a')).toEqual(['a-1', 'a', 'a-2'])
    expect(await docsHtml('## !\n## ?', page)).toBe('\n<h2>!</h2>\n<h2>?</h2>\n')
})

test('an image is its alt text', async () => {
    expect(await docsHtml('![The <menu>](menu.png)', ['users', 'omegaweb', 'index']))
        .toContain('<span>The &#x3C;menu></span>')
})

describe('the markdown of a page', () => {
    test('is its file as the server gives it, also that of a folder', async () => {
        expect(await readMarkdown('omegaweb', 'developers', 'zebra.md')).toBe('# A `first` page\n\nText\n')
        expect(await readMarkdown('omegaweb', 'developers', 'architecture', 'index.md')).toBe('# Layout\n')
    })

    test.each([
        [[]],
        [['omegaweb', 'admin', 'index.md']],
        [['developers', 'omegaweb', 'zebra.md']],
        [['omegaweb', 'developers', 'zebra']],
        [['omegaweb', 'developers', 'Not A Page.md']],
        [['omegaweb', 'developers', 'picture.png']],
        [['omegaweb', 'developers', '.md']],
        [['omegaweb', 'developers', '..', 'users', 'index.md']],
        [['omegaweb', 'developers', 'architecture/chat.md']],
        [['omegaweb', 'developers', 'architecture%2Fchat.md']],
    ])('is not found at %j, with nothing asked of the server', async file => {
        await expect(readMarkdown(...file)).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
        expect(requested).toEqual([])
    })

    test('is not found for a file the server has and the tree does not', async () => {
        served['/developers/omegaweb/no-index/'] = JSON.stringify([
            { name: 'broken.md', type: 'other' },
            { name: 'only.md', type: 'file' },
        ])
        const left = ['no-index/broken', 'no-index/index', 'no-index', 'architecture']
        for (const page of left) {
            served[`/developers/omegaweb/${page}.md`] = '# Left out\n'
            await expect(readMarkdown('omegaweb', 'developers', ...`${page}.md`.split('/')))
                .rejects.toMatchObject({ errorCode: 'NOT FOUND' })
            expect(requested).not.toContain(`/developers/omegaweb/${page}.md`)
        }
    })

    test.each(['status', 'redirect'] as const)('is a server error, logged once, when its file fails by %s', async fault => {
        failing['/developers/omegaweb/zebra.md'] = fault
        await expect(readMarkdown('omegaweb', 'developers', 'zebra.md'))
            .rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        expect(logged).toEqual([expect.stringContaining('/developers/omegaweb/zebra.md')])
    })

    test('is a server error below a folder that cannot be listed', async () => {
        failing['/developers/omegaweb/architecture/'] = 'status'
        await expect(readMarkdown('omegaweb', 'developers', 'architecture', 'chat.md'))
            .rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
    })

    test.each<[DocsPath, string, DocsPath]>([
        [['developers', 'omegaweb', 'architecture', 'docs'], '../testing.md', ['developers', 'omegaweb', 'testing']],
        [['users', 'omegaweb', 'index'], '../developers/index.md', ['developers', 'omegaweb', 'index']],
    ])('is where the links to it from other markdown lead: from %j by %s to %j', (from, link, to) => {
        expect(new URL(link, `https://omega.test${docsLib.docsMarkdownHref(from)}`).pathname)
            .toBe(docsLib.docsMarkdownHref(to))
    })
})

describe('the list of the pages', () => {
    const notWhole = 'Some of the documentation could not be read'

    test('has a section for each source, with links to the markdown of its pages in the order of the tree', async () => {
        served['/developers/omegaweb/index.md'] = '# Omegaweb\n\n[The folder](architecture/index.md) comes first.\n'
        const list = await readList()
        expect(list).toMatch(/^# .+\n\n> .+\n\n.+ https:\/\/omega\.test\/docs as html\. .+\n\n## /)
        expect(list.slice(list.indexOf('## '))).toBe([
            '## Brukere: Omegaweb',
            '',
            '- [Omegaweb](https://omega.test/docs/md/omegaweb/users/index.md)',
            '',
            '## Utviklere: Omegaweb',
            '',
            '- [Omegaweb](https://omega.test/docs/md/omegaweb/developers/index.md)',
            '- [Layout](https://omega.test/docs/md/omegaweb/developers/architecture/index.md)',
            '  - [Chat](https://omega.test/docs/md/omegaweb/developers/architecture/chat.md)',
            '- [A first page](https://omega.test/docs/md/omegaweb/developers/zebra.md)',
            '- no-index',
            '  - [Only](https://omega.test/docs/md/omegaweb/developers/no-index/only.md)',
            '',
        ].join('\n'))
    })

    test.each([
        ['a folder', '/developers/omegaweb/architecture/', 'architecture/'],
        ['a tab', '/users/', '## Brukere'],
    ])('leaves out %s that cannot be read, and says so', async (_, address, leftOut) => {
        expect(await readList()).not.toContain(notWhole)
        failing[address] = 'status'
        const list = await readList()
        expect(list).toContain(notWhole)
        expect(list).not.toContain(leftOut)
        expect(list).toContain('developers/zebra.md')
    })

    test('is a server error when no tab can be read', async () => {
        failing = { '/developers/': 'status', '/users/': 'status' }
        await expect(readList()).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
    })
})

function readMarkdown(...file: string[]) {
    return docsOperations.readMarkdown({ session, params: { file } })
}

function readList() {
    return docsOperations.readList({ session, params: { origin: 'https://omega.test' } })
}

function read(...path: string[]) {
    return docsOperations.read({ session, params: { path } })
}

async function readTree() {
    return (await readReading()).tree
}

function readReading() {
    return docsOperations.readTree({ session, params: { tab: 'developers' } })
}

function outline(node: DocsNode): unknown[] {
    return [node.title, node.children.map(outline)]
}

/** The outline of what is in the source `omegaweb`. */
function outlineOfSource(tree: DocsNode) {
    return tree.children[0].children.map(outline)
}

/** The folder at the address as nginx lists it, or null where no file is below it. */
function listing(address: string): string | null {
    const below = Object.keys(files).filter(file => file.startsWith(address)).map(file => file.slice(address.length))
    if (!address.endsWith('/') || !below.length) return null
    return JSON.stringify(Array.from(new Set(below.map(file => file.split('/')[0]))).map(name => ({
        name,
        type: below.includes(name) ? 'file' : 'directory',
        mtime: 'Thu, 24 Dec 2026 15:46:17 GMT',
    })))
}
