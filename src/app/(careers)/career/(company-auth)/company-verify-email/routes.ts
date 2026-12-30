import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'

export const companyVerifyEmailRoutes = routes({ site: 'CAREERS', mount: '/company-verify-email' }, {
    page: page('/', {}, { query: { token: QueryParams.token } }),
})
