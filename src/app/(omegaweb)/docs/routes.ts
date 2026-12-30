import { by } from '@/lib/routes/by'
import { dynamicFolder, dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { segments } from '@/lib/routes/segments'

export const docsRoutes = routes({ site: 'OMEGAWEB', mount: '/docs' }, {
    frontpage: page('/'),
    tab: dynamicFolder('[tab]', by<{ tab: string }>().name('tab'), {
        node: dynamicPage('[[...path]]', segments.path),
    }),
})
