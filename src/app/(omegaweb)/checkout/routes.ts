import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const checkoutRoutes = routes({ site: 'OMEGAWEB', mount: '/checkout' }, {
    page: page('/'),
})
