import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const newStudentRoutes = routes({ site: 'OMEGAWEB', mount: '/new-student' }, {
    page: page('/'),
})
