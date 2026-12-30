import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const revueTermsRoutes = routes({ site: 'REVUE', mount: '/terms' }, {
    page: page('/'),
})
