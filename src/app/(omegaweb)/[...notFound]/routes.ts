import { dynamicPage } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { segments } from '@/lib/routes/segments'

export const omegaNotFoundRoutes = routes({ site: 'OMEGAWEB', mount: '' }, {
    notFound: dynamicPage('[...notFound]', segments.path),
})
