import { by } from '@/lib/routes/by'
import { dynamicFolder, dynamicPage, page } from '@/lib/routes/page'
import { addressOfRoute, addressesOfRoutes, paramsOf, routes, searchOf } from '@/lib/routes/routes'
import { oneOf, segments } from '@/lib/routes/segments'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { describe, expect, test } from '@jest/globals'
import type { Mount } from '@/lib/routes/routes'

const routesAt = (mount: Mount) => routes(mount, {
    index: page('/'),
    user: dynamicPage('users/[username]', by<{ username: string }>().name('username'), {
        posts: page('posts', { post: dynamicPage('[postId]', segments.id) }),
    }),
    companies: page('companies', {
        company: dynamicPage('[nameAndId]', by<{ title: string, id: number }>().nameAndId({ name: 'title', id: 'id' }), {
            user: dynamicPage('users/[userNameAndId]', segments.personAndId),
        }),
    }, { query: { name: QueryParams.companyName, tags: QueryParams.eventTags } }),
    kind: dynamicFolder('kinds/[kind]', oneOf('size', ['big', 'small']), { year: dynamicPage('[year]', segments.year) }),
    issue: dynamicPage('issues/[...yearAndName]', segments.yearNameAndId),
    docs: dynamicPage('docs/[[...path]]', segments.path),
    files: dynamicPage('files/[...path]', segments.path),
})
const careers = routesAt({ site: 'CAREERS', mount: '' })
const { user, companies, kind, issue, docs, files } = careers
const kake = { title: 'Kake & Co', id: 12 }

describe('a link', () => {
    test('has the address of its page where the part is mounted', () => {
        expect(careers.index.href).toBe('/career')
        expect(routesAt({ site: 'OMEGAWEB', mount: '' }).index.href).toBe('/')
        expect(routesAt({ site: 'OMEGAWEB', mount: '/a' }).index.href).toBe('/a')
        expect(routesAt({ site: 'OMEGAWEB', mount: '/a' }).companies.href).toBe('/a/companies')
    })

    test('has the data it is given in its address, encoded once', () => {
        expect(user({ username: 'a/b å%' }).posts.post({ id: 7 }).href).toBe('/career/users/a%2Fb%20%C3%A5%25/posts/7')
        expect(companies.company(kake).href).toBe('/career/companies/kake-%26-co-12')
        expect(companies.company(kake).user({ firstname: 'Kari', lastname: 'Å', id: 3 }).href)
            .toBe('/career/companies/kake-%26-co-12/users/kari-%c3%85-3')
        expect(kind({ size: 'big' }).year({ year: 2026 }).href).toBe('/career/kinds/big/2026')
        expect(issue({ year: 2026, name: 'Nr 1', id: 4 }).href).toBe('/career/issues/2026/nr-1-4')
    })

    test('has every segment of a path, and none of an empty one', () => {
        expect(docs({ path: ['a/b', 'c'] }).href).toBe('/career/docs/a%2Fb/c')
        expect(docs({ path: [] }).href).toBe('/career/docs')
        expect(files({ path: ['a', 'b.md'] }).href).toBe('/career/files/a/b.md')
    })

    test('carries the search parameters given', () => {
        expect(companies.query({ name: 'Kake & co', tags: ['a', 'b'] }).href)
            .toBe('/career/companies?company-name=Kake%20%26%20co&event-tags=a%2Cb')
        expect(companies.query({ name: null }).href).toBe('/career/companies')
        expect(companies.query({ name: 'x' }).hash('her').href).toBe('/career/companies?company-name=x#her')
    })
})

describe('a route', () => {
    test('reads what its link wrote, and that of the pages above', () => {
        expect(paramsOf(user.posts.post, { username: 'a/b å%', postId: '7' })).toEqual({ username: 'a/b å%', postId: 7 })
        expect(paramsOf(companies.company.user, { nameAndId: 'kake-12', userNameAndId: 'kari-å-3' }))
            .toEqual({ nameAndId: { name: 'kake', id: 12 }, userNameAndId: { name: 'kari-å', id: 3 } })
        expect(paramsOf(kind.year, { kind: 'small', year: '2026' })).toEqual({ kind: 'small', year: 2026 })
        expect(paramsOf(issue, { yearAndName: ['2026', 'nr-1-4'] }))
            .toEqual({ yearAndName: { year: 2026, name: 'nr-1', id: 4 } })
        expect(paramsOf(docs, { path: ['a/b', 'c'] })).toEqual({ path: ['a/b', 'c'] })
        expect(paramsOf(docs, {})).toEqual({ path: [] })
        expect(searchOf(companies, { 'company-name': 'Kake', other: 'x' })).toEqual({ name: 'Kake', tags: null })
    })

    test.each([
        ...['syv', '0', '012', '-1', '1.0', '7a', '', '2147483648'].map(postId => [
            `an id written '${postId}'`, () => paramsOf(user.posts.post, { username: 'a', postId }),
        ] as const),
        ...[
            'kake', 'kake-', 'kake-0', 'kake-012', 'kake-12abc', 'kake-1e3', 'kake- 12', 'kake-12-', 'kake-2147483648',
        ].flatMap(text => [
            [`a name and an id written '${text}'`, () => paramsOf(companies.company, { nameAndId: text })],
            [`a person and an id written '${text}'`, () => (
                paramsOf(companies.company.user, { nameAndId: 'kake-12', userNameAndId: text })
            )],
            [`an issue written '${text}'`, () => paramsOf(issue, { yearAndName: ['2026', text] })],
        ] as const),
        ['a value that is not declared', () => paramsOf(kind, { kind: 'medium' })],
        ['a year of three digits', () => paramsOf(kind.year, { kind: 'big', year: '202' })],
        ['an issue without a name', () => paramsOf(issue, { yearAndName: ['2026'] })],
        ['an issue with something under it', () => paramsOf(issue, { yearAndName: ['2026', 'nr-1-4', 'x'] })],
        ['data above it that cannot be read', () => paramsOf(kind.year, { kind: 'medium', year: '2026' })],
    ])('reads nothing from %s', (_, read) => {
        expect(read()).toBeNull()
    })

    test.each(['Kake & Co', 'å/b', 'A-1', '-', '', '12', '100%', 'x-0'])('reads the id after the name \'%s\'', name => {
        const written = (href: string) => decodeURIComponent(href.split('/').at(-1) ?? '')
        const company = companies.company({ title: name, id: 12 })
        const person = company.user({ firstname: name, lastname: name, id: 30 })
        expect(paramsOf(companies.company.user, { nameAndId: written(company.href), userNameAndId: written(person.href) }))
            .toMatchObject({ nameAndId: { id: 12 }, userNameAndId: { id: 30 } })
        expect(paramsOf(issue, { yearAndName: ['2026', written(issue({ year: 2026, name, id: 101 }).href)] }))
            .toMatchObject({ yearAndName: { id: 101 } })
    })

    test('is refused by a page whose folder has other names in brackets', () => {
        expect(() => paramsOf(user, { name: 'a' })).toThrow('no [username] for /career/users/[username]')
        expect(() => paramsOf(files, {})).toThrow('no [path] for /career/files/[...path]')
    })
})

test('a part tells the addresses of its pages, and a page or a folder its own', () => {
    expect(addressesOfRoutes(careers)).toEqual([
        '/career', '/career/users/[username]', '/career/users/[username]/posts',
        '/career/users/[username]/posts/[postId]', '/career/companies', '/career/companies/[nameAndId]',
        '/career/companies/[nameAndId]/users/[userNameAndId]', '/career/kinds/[kind]/[year]',
        '/career/issues/[...yearAndName]', '/career/docs/[[...path]]', '/career/files/[...path]',
    ])
    expect(addressesOfRoutes({})).toBeNull()
    expect(addressOfRoute(user.posts.post)).toBe('/career/users/[username]/posts/[postId]')
    expect(addressOfRoute(careers.index)).toBe('/career')
    expect(addressOfRoute(kind)).toBe('/career/kinds/[kind]')
    expect(addressOfRoute(user({ username: 'a' }))).toBeNull()
})
