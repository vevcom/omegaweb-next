import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const careerTermsRoutes = routes({ site: 'CAREERS', mount: '/terms' }, {
    page: page('/'),
})
