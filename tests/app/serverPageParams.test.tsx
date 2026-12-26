import './requestHeaders'
import { Session } from '@/auth/session/Session'
import { ServiceError } from '@/services/error'
import { beforeEach, expect, jest, test } from '@jest/globals'
import type { LayoutOperationArgs, PageOperationArgs } from '@/app/ServerPage'

// Every read finds nothing, so no page reads on. The pages are imported after the mocks.
const mockRead = jest.fn<(args: { params: object }) => Promise<never>>()
const mockAs = (...names: string[]) => Object.fromEntries(names.map(name => [name, mockRead]))
jest.mock('../../src/app/_capabilities/groups/committees/serverCapabilities', () => ({
    committeeServerCapabilities: mockAs('read'),
}))
jest.mock('../../src/app/_capabilities/articleCategories/serverCapabilities', () => ({
    articleCategoryServerCapabilities: { ...mockAs('read'), readArticleInCategory: () => new Promise(() => undefined) },
}))
jest.mock('../../src/app/_capabilities/images/dynamic/serverCapabilities', () => ({
    dynamicImageServerCapabilities: mockAs('readCollection'),
}))
jest.mock('../../src/app/_capabilities/apiKeys/serverCapabilities', () => ({
    apiKeyServerCapabilities: mockAs('read'),
}))
jest.mock('../../src/app/_capabilities/applications/periods/serverCapabilities', () => ({
    applicationPeriodServerCapabilities: mockAs('read'),
}))
jest.mock('../../src/app/_capabilities/revue/groups/serverCapabilities', () => ({
    revueGroupServerCapabilities: mockAs('readInRevue'),
}))
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(Session.empty()) },
}))
jest.mock('../../src/app/domainContextOfRequest', () => ({ redirectToServingDomain: () => undefined }))
jest.mock('../../src/app/sharingMetadata', () => ({ metadataOfPage: () => ({}) }))
const serverPageModule = import('@/app/ServerPage')

const NAME = 'Årets 100 % a%2Fb/c'
const ENCODED = encodeURIComponent(NAME)

// As Next hands them over: encoded to a page and a layout, decoded to generateMetadata.
const propsOf = <Params extends object>(params: Params) => ({
    params: Promise.resolve(params),
    searchParams: Promise.resolve({}),
})

beforeEach(() => {
    mockRead.mockReset()
    mockRead.mockRejectedValue(new ServiceError('NOT FOUND', 'Finnes ikke'))
})

test('a page, its metadata and a layout get their params decoded once', async () => {
    const { serverPage, serverLayout } = await serverPageModule
    const operation = jest.fn(({ params }: PageOperationArgs<{ name: string, path: string[] }>) => params)
    const layoutOperation = jest.fn(({ params }: LayoutOperationArgs<{ name: string }>) => params)
    const { page, generateMetadata } = serverPage({ operation, metadata: () => ({}), render: () => null })
    const layout = serverLayout({ operation: layoutOperation, render: () => null })

    await page(propsOf({ name: ENCODED, path: [ENCODED, 'b'] }))
    await generateMetadata(propsOf({ name: NAME, path: [NAME, 'b'] }))
    await layout({ ...propsOf({ name: ENCODED }), children: null })

    expect(operation.mock.calls.map(([{ params }]) => params)).toEqual(Array(2).fill({ name: NAME, path: [NAME, 'b'] }))
    expect(layoutOperation.mock.calls.map(([{ params }]) => params)).toEqual([{ name: NAME }])
})

test.each([
    [
        'a committee',
        () => import('@/app/(omegaweb)/committees/[shortName]/page'),
        { shortName: ENCODED },
        { shortName: NAME },
    ],
    [
        'an article',
        () => import('@/app/(omegaweb)/articles/[category]/[nameAndId]/page'),
        { category: ENCODED, nameAndId: 'a-1' },
        { name: NAME },
    ],
    [
        'an album',
        () => import('@/app/(omegaweb)/image-collections/dynamic/[name]/page'),
        { name: ENCODED },
        { collectionName: NAME },
    ],
    ['an API key', () => import('@/app/(omegaweb)/admin/api-keys/[name]/page'), { name: ENCODED }, { name: NAME }],
    [
        'an application period',
        () => import('@/app/(omegaweb)/applications/[periodName]/page'),
        { periodName: ENCODED },
        { name: NAME },
    ],
    [
        'the countdown of an application period',
        () => import('@/app/(omegaweb)/applications/[periodName]/countdown/page'),
        { periodName: ENCODED },
        { name: NAME },
    ],
    [
        'a group of a revue',
        () => import('@/app/(revue)/revue/[year]/groups/[name]/page'),
        { year: '2026', name: ENCODED },
        { year: 2026, name: NAME },
    ],
])('the page of %s reads it by its name', async (_, load, params, read) => {
    const { default: page } = await load()
    // `apply`, as no one type fits the params of every page in the table.
    await expect(Reflect.apply(page, null, [propsOf(params)]))
        .rejects.toHaveProperty('digest', expect.stringContaining('404'))

    expect(mockRead.mock.calls).toEqual([[{ params: read }]])
})

test.each([
    [
        'a committee',
        () => import('@/app/(omegaweb)/committees/[shortName]/layout'),
        { shortName: ENCODED },
        { shortName: NAME },
    ],
    [
        'an article category',
        () => import('@/app/(omegaweb)/articles/[category]/layout'),
        { category: ENCODED },
        { name: NAME },
    ],
])('the layout of %s reads it by its name', async (_, load, params, read) => {
    const { default: layout } = await load()
    await expect(Reflect.apply(layout, null, [{ ...propsOf(params), children: null }]))
        .rejects.toHaveProperty('digest', expect.stringContaining('404'))

    expect(mockRead.mock.calls).toEqual([[{ params: read }]])
})
