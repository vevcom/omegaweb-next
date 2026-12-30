import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const careerRoutes = routes({ site: 'CAREERS', mount: '' }, {
    frontpage: page('/'),
})
