import { by } from '@/lib/routes/by'
import { dynamicPage } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { User } from '@/prisma-generated-pn-types'

export const revueUserRoutes = routes({ site: 'REVUE', mount: '/users' }, {
    user: dynamicPage('[username]', by<User>().name('username')),
})
