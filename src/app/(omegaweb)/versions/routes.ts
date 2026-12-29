import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const versionRoutes = routes({ site: 'OMEGAWEB', mount: '/versions' }, {
    page: page('/'),
})
