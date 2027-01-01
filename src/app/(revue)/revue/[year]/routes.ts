import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { Revue, RevueGroup } from '@/prisma-generated-pn-types'

export const revueYearRoutes = routes({ site: 'REVUE', mount: '' }, {
    revue: dynamicPage('[year]', by<Revue>().year('year'), {
        group: dynamicPage('groups/[name]', by<RevueGroup>().name('name')),
        teaser: page('teaser'),
    }),
})
