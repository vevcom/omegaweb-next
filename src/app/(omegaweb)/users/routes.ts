import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { User } from '@/prisma-generated-pn-types'

export const userRoutes = routes({ site: 'OMEGAWEB', mount: '/users' }, {
    list: page('/', {}, { query: { search: QueryParams.search } }),
    user: dynamicPage('[username]', by<User>().name('username'), {
        account: page('account', { transactions: page('transactions') }),
        chat: page('chat'),
        dots: page('dots'),
        editProfile: page('edit-profile'),
        feed: page('feed', {}, { query: { archived: QueryParams.archived } }),
        flairs: page('flairs'),
        groups: page('groups'),
        mail: page('mail'),
        manage: page('manage'),
        membershipStatus: page('membership-status'),
        menu: page('menu'),
        notifications: page('notifications'),
        omegaId: page('omegaid'),
        permissions: page('permissions'),
        registrations: page('registrations'),
        settings: page('settings'),
        theme: page('theme'),
    }),
})
