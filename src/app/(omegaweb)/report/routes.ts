import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const reportRoutes = routes({ site: 'OMEGAWEB', mount: '/report' }, {
    page: page('/'),
})
