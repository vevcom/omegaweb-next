import 'tests/askedInPlace'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'
import type { ExpandedArticleCategoryWithVisibility } from '@/services/articleCategories/types'

const mockSession: AnySession = testSession({ permissions: ['ARTICLE_CATEGORY_ADMIN'] })

// The session, the router and the pop-ups are read from providers a page has, so they are given by mocks. The list is
// imported after the mocks, since an import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: () => undefined, push: () => undefined }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ to, children }: { to: { href: string }, children: ReactNode }) => <a href={to.href}>{children}</a>,
}))
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({ __esModule: true, default: () => null }))
const loading = import('@/app/(omegaweb)/articles/[category]/SideBar')
let SideBar: Awaited<typeof loading>['default']
let category: ExpandedArticleCategoryWithVisibility

beforeAll(async () => {
    SideBar = (await loading).default
    const { id, name } = await articleCategoryOperations.create.internalCall({
        data: { name: 'Guider', description: 'Laget av testen', visibilityAdminRequirements: [{ conditions: [] }] },
    })
    const article = await articleCategoryOperations.addArticleToCategory.internalCall({ params: { id } })
    await prisma.article.update({ where: { id: article.id }, data: { name: 'Hytta' } })
    category = await articleCategoryOperations.read.internalCall({ params: { name } })
})

describe('the list of a category\'s articles', () => {
    test('asks before an article is deleted, and before all of them are with the category', () => {
        const markup = renderToStaticMarkup(<SideBar category={category}>{null}</SideBar>)

        expect(markup).toContain('<q>Er du sikker på at du vil slette artikkelen «Hytta»? Dette kan ikke angres.</q>')
        expect(markup).toContain('Dette sletter også alle artiklene i kategorien.</q>')
    })

    test('names the article on the button that deletes it', () => {
        const markup = renderToStaticMarkup(<SideBar category={category}>{null}</SideBar>)

        expect(markup).toContain('aria-label="Slett artikkelen Hytta"')
    })

    test.each(['Guider', '50%', 'a/b', 'a?b#c'])('links to an article in the category %s', name => {
        const markup = renderToStaticMarkup(<SideBar category={{ ...category, name }}>{null}</SideBar>)
        const href = /<a href="([^"]*)">HYTTA</.exec(markup)?.[1] ?? ''
        const parts = new URL(href, 'http://localhost').pathname.split('/').slice(1).map(decodeURIComponent)

        expect(parts).toEqual(['articles', name, `hytta-${category.articles[0].id}`])
    })
})
