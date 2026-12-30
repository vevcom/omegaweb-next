import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { Ombul } from '@/prisma-generated-pn-types'

export const ombulRoutes = routes({ site: 'OMEGAWEB', mount: '/ombul' }, {
    list: page('/'),
    ombul: dynamicPage('[...yearAndName]', by<Ombul>().yearNameAndId({ year: 'year', name: 'name', id: 'id' })),
})
