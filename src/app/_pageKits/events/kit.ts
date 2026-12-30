import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { PageKit } from '@/lib/routes/pageKit'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { EventPages } from './config'
import type { Event } from '@/prisma-generated-pn-types'

const listQuery = {
    eventTags: QueryParams.eventTags,
    eventKinds: QueryParams.eventKinds,
    search: QueryParams.search,
}

/** The coming events, their archive, one event and its attendance, where a site has them. */
export const eventPageKit = PageKit(({ mount }: EventPages) => routes(mount, {
    list: page('/', {}, { query: listQuery }),
    archive: page('archive', {}, { query: listQuery }),
    event: dynamicPage('[nameAndId]', by<Event>().nameAndId({ name: 'name', id: 'id' }), {
        attendance: page('attendance'),
    }),
}))
