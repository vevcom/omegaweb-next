import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const omegaTermsRoutes = routes({ site: 'OMEGAWEB', mount: '/terms' }, {
    page: page('/'),
})
