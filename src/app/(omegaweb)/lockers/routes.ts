import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { Locker } from '@/prisma-generated-pn-types'

export const lockerRoutes = routes({ site: 'OMEGAWEB', mount: '/lockers' }, {
    list: page('/'),
    locker: dynamicPage('[id]', by<Locker>().id('id')),
})
