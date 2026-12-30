import { dynamicFolder, dynamicPage, page } from '@/lib/routes/page'
import { PageKit } from '@/lib/routes/pageKit'
import { routes } from '@/lib/routes/routes'
import { oneOf, segments } from '@/lib/routes/segments'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { MailServerPages } from './config'

/** The parts of the mail server with a page of their own, as the url names them. */
export const mailServerPartArray = ['mailingList', 'alias', 'mailaddressExternal'] as const

/** The mail server admin: its parts, and each node of the mail flow, which groups and users are too. */
export const mailServerPageKit = PageKit(({ mount }: MailServerPages) => routes(mount, {
    frontpage: page('/'),
    part: dynamicPage('[filter]', oneOf('part', mailServerPartArray), {}, {
        query: { onlyOwned: QueryParams.onlyOwned },
    }),
    nodesOf: dynamicFolder('[filter]', oneOf('type', [...mailServerPartArray, 'group', 'user']), {
        node: dynamicPage('[id]', segments.id),
    }),
}))
