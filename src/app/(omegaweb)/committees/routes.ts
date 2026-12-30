import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { Committee, CommitteeParticipationInApplicationPeriod } from '@/prisma-generated-pn-types'

export const committeeRoutes = routes({ site: 'OMEGAWEB', mount: '/committees' }, {
    list: page('/', {}, { query: { search: QueryParams.search } }),
    committee: dynamicPage('[shortName]', by<Committee>().name('shortName'), {
        about: page('about'),
        admin: page('admin'),
        applicationPeriods: page('application-periods', {
            participation: dynamicPage('[participationId]', by<CommitteeParticipationInApplicationPeriod>().id('id')),
        }),
        chat: page('chat'),
        members: page('members'),
    }),
})
