import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { InterestGroup } from '@/prisma-generated-pn-types'

export const interestGroupRoutes = routes({ site: 'OMEGAWEB', mount: '/interest-groups' }, {
    list: page('/'),
    interestGroup: dynamicPage('[id]', by<InterestGroup>().id('id')),
})
