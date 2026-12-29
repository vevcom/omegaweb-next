import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { Revue, RevueGroup } from '@/prisma-generated-pn-types'

export const revueAdminRoutes = routes({ site: 'REVUE', mount: '/admin' }, {
    frontpage: page('/'),
    groups: page('groups', { group: dynamicPage('[name]', by<RevueGroup>().name('name')) }),
    revues: page('revues', { revue: dynamicPage('[year]', by<Revue>().year('year')) }),
})
