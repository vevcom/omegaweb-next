import { GET as getList } from '@/app/(omegaweb)/docs/llms.txt/route'
import { GET as getMarkdown } from '@/app/(omegaweb)/docs/md/[...path]/route'
import logger from '@/lib/logger'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { NextRequest } from 'next/server'

const page = '# Omegaweb\n'
const served: Record<string, string> = {
    '/developers/': '[{ "name": "omegaweb", "type": "directory" }]',
    '/developers/omegaweb/': '[{ "name": "index.md", "type": "file" }]',
    '/developers/omegaweb/index.md': page,
    '/users/': '[]',
}

beforeEach(() => {
    process.env.DOCS_URL = 'http://docs.test'
    jest.spyOn(logger, 'error').mockImplementation(() => logger)
    jest.spyOn(globalThis, 'fetch').mockImplementation(input => {
        const url = input instanceof Request ? input.url : input.toString()
        const body = served[url.replace('http://docs.test', '')]
        return Promise.resolve(new Response(body, { status: body === undefined ? 404 : 200 }))
    })
})

afterEach(() => {
    jest.restoreAllMocks()
})

describe('the markdown of a page', () => {
    test('is sent as markdown', async () => {
        const response = await askForMarkdown('omegaweb', 'developers', 'index.md')
        expect(response.status).toBe(200)
        expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8')
        expect(await response.text()).toBe(page)
    })

    test('is a 404 in plain text for a page that does not exist', async () => {
        const response = await askForMarkdown('omegaweb', 'developers', 'missing.md')
        expect(response.status).toBe(404)
        expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8')
    })

    test('is a 500 in plain text when the docs server fails', async () => {
        jest.mocked(globalThis.fetch).mockRejectedValue(new TypeError('fetch failed'))
        const response = await askForMarkdown('omegaweb', 'developers', 'index.md')
        expect(response.status).toBe(500)
        expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8')
    })
})

test('the list is plain text, with links to the domain the browser asked and not the host Next listens on', async () => {
    const response = await getList(new NextRequest('http://localhost:3000/docs/llms.txt', {
        headers: { host: 'omega.ntnu.no' },
    }))
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8')
    const list = await response.text()
    expect(list).toContain('](https://omega.ntnu.no/docs/md/omegaweb/developers/index.md)')
    expect(list).not.toContain('localhost')
})

test('the docs are refused to an API key that is unknown, in plain text', async () => {
    const withBadKey = { headers: { host: 'omega.ntnu.no', authorization: 'id=2147483647&key=unknown' } }
    const answers = [
        await getList(new NextRequest('http://localhost:3000/docs/llms.txt', withBadKey)),
        await getMarkdown(new Request('http://localhost:3000/docs/md/omegaweb/developers/index.md', withBadKey), {
            params: Promise.resolve({ path: ['omegaweb', 'developers', 'index.md'] }),
        }),
    ]
    for (const answer of answers) {
        expect(answer.status).toBe(401)
        expect(answer.headers.get('Content-Type')).toBe('text/plain; charset=utf-8')
    }
})

function askForMarkdown(...path: string[]) {
    return getMarkdown(
        new Request(`http://localhost:3000/docs/md/${path.join('/')}`),
        { params: Promise.resolve({ path }) },
    )
}
