import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { NewsArticle } from '@/prisma-generated-pn-types'

export const newsRoutes = routes({ site: 'OMEGAWEB', mount: '/news' }, {
    list: page('/'),
    archive: page('archive'),
    article: dynamicPage('[nameAndId]', by<NewsArticle>().nameAndId({ name: 'articleName', id: 'id' })),
})
