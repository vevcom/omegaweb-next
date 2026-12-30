import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { JobAdPagesConfig } from './config'
import type { SiteName } from '@/lib/sites/site'
import type { JobAd } from '@/prisma-generated-pn-types'

/** The current job ads, their archive and one job ad, where a site has them. */
export function jobAdRoutes<const OnSite extends SiteName>({ site, mountPath }: JobAdPagesConfig & { site: OnSite }) {
    return routes({ site, mount: mountPath }, {
        list: page('/'),
        archive: page('archive'),
        jobAd: dynamicPage('[nameAndId]', by<JobAd>().nameAndId({ name: 'articleName', id: 'id' })),
    })
}
