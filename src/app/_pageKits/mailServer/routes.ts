import { dynamicFolder, dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { oneOf, segments } from '@/lib/routes/segments'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { MailServerPagesConfig } from './config'
import type { SiteName } from '@/lib/sites/site'

/** The parts of the mail server with a page of their own, as the url names them. */
export const mailServerPartArray = ['mailingList', 'alias', 'mailaddressExternal'] as const

/** The mail server admin: its parts, and each node of the mail flow, which groups and users are too. */
export function mailServerRoutes<const OnSite extends SiteName>(
    { site, mountPath }: MailServerPagesConfig & { site: OnSite },
) {
    return routes({ site, mount: mountPath }, {
        frontpage: page('/'),
        part: dynamicPage('[filter]', oneOf('part', mailServerPartArray), {}, {
            query: { onlyOwned: QueryParams.onlyOwned },
        }),
        nodesOf: dynamicFolder('[filter]', oneOf('type', [...mailServerPartArray, 'group', 'user']), {
            node: dynamicPage('[id]', segments.id),
        }),
    })
}
