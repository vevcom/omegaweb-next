import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { ApplicationPeriod } from '@/prisma-generated-pn-types'

export const applicationRoutes = routes({ site: 'OMEGAWEB', mount: '/applications' }, {
    list: page('/'),
    period: dynamicPage('[periodName]', by<ApplicationPeriod>().name('name'), { countdown: page('countdown') }),
})
