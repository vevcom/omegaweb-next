import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { Article, ArticleCategory } from '@/prisma-generated-pn-types'

export const articleRoutes = routes({ site: 'OMEGAWEB', mount: '/articles' }, {
    categories: page('/'),
    category: dynamicPage('[category]', by<ArticleCategory>().name('name'), {
        article: dynamicPage('[nameAndId]', by<Article>().nameAndId({ name: 'name', id: 'id' })),
    }),
})
