import { dynamicPage } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { segments } from '@/lib/routes/segments'

export const careerNotFoundRoutes = routes({ site: 'CAREERS', mount: '' }, {
    notFound: dynamicPage('[...notFound]', segments.path),
})
