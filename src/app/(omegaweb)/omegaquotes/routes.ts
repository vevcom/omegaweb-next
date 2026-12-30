import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const omegaquoteRoutes = routes({ site: 'OMEGAWEB', mount: '/omegaquotes' }, {
    page: page('/'),
})
