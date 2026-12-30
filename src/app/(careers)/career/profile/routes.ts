import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const careerProfileRoutes = routes({ site: 'CAREERS', mount: '/profile' }, {
    page: page('/'),
})
