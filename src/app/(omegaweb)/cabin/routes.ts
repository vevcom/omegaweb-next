import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const cabinRoutes = routes({ site: 'OMEGAWEB', mount: '/cabin' }, {
    frontpage: page('/'),
    book: page('book'),
})
