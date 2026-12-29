import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'

export const careerAdminRoutes = routes({ site: 'CAREERS', mount: '/admin' }, {
    frontpage: page('/'),
    companies: page('companies', {}, { query: { companyName: QueryParams.companyName } }),
    highlights: page('highlights'),
})
