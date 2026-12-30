import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'

export const companyLoginRoutes = routes({ site: 'CAREERS', mount: '/company-login' }, {
    page: page('/', {}, { query: { callbackUrl: QueryParams.callbackUrl } }),
})
