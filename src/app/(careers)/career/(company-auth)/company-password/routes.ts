import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'

export const companyPasswordRoutes = routes({ site: 'CAREERS', mount: '/company-password' }, {
    page: page('/', {}, { query: { token: QueryParams.token } }),
})
