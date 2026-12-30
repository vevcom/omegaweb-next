import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'

export const omegaRoutes = routes({ site: 'OMEGAWEB', mount: '' }, {
    frontpage: page('/', {}, { query: { frontpageVersion: QueryParams.frontpageVersion } }),
})
