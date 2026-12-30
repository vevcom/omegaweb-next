import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { PageKit } from '@/lib/routes/pageKit'
import { routes } from '@/lib/routes/routes'
import type { JobAd } from '@/prisma-generated-pn-types'

/** The current job ads, their archive and one job ad, where a site has them. Both sites show the same job ads. */
export const jobAdPageKit = PageKit(({ mount }) => routes(mount, {
    list: page('/'),
    archive: page('archive'),
    jobAd: dynamicPage('[nameAndId]', by<JobAd>().nameAndId({ name: 'articleName', id: 'id' })),
}))
