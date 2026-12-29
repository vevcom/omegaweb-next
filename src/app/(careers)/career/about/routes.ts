import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const careerAboutRoutes = routes({ site: 'CAREERS', mount: '/about' }, {
    page: page('/'),
})
