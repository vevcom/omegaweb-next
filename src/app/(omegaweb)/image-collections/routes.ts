import { SpecialCollection } from '@/prisma-generated-pn-types'
import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { oneOf } from '@/lib/routes/segments'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { ImageCollection } from '@/prisma-generated-pn-types'

export const imageCollectionRoutes = routes({ site: 'OMEGAWEB', mount: '/image-collections' }, {
    list: page('/', {}, { query: { onlyAdministratedCollections: QueryParams.onlyAdministratedCollections } }),
    dynamic: dynamicPage('dynamic/[name]', by<ImageCollection>().name('name')),
    special: dynamicPage('special/[specialName]', oneOf('special', Object.values(SpecialCollection))),
})
