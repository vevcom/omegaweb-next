import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const revueRoutes = routes({ site: 'REVUE', mount: '' }, {
    frontpage: page('/'),
})
