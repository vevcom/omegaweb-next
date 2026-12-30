import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const bulshitRoutes = routes({ site: 'OMEGAWEB', mount: '/bulshit' }, {
    page: page('/'),
})
