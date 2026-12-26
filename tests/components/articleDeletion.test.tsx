import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'
import type { ExpandedArticleCategoryWithVisibility } from '@/services/articleCategories/types'

const mockSession: AnySession = testSession({ permissions: ['ARTICLE_CATEGORY_ADMIN'] })

// The session, the router and the pop-ups are read from providers a page has, so they are given by mocks, and what
// asks before a submit is its question alone, which is otherwise shown only once its button is pressed. The list is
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
    default: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({ __esModule: true, default: () => null }))
jest.mock('../../src/app/_components/UI/ConfirmedSubmit', () => ({
    __esModule: true,
    default: ({ text }: { text?: string }) => <q>{text}</q>,
}))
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
})
