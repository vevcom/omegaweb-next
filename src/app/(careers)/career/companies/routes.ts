import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import { QueryParams } from '@/lib/queryParams/queryParams'
import type { Company, CompanyUser } from '@/prisma-generated-pn-types'

export const companyRoutes = routes({ site: 'CAREERS', mount: '/companies' }, {
    list: page('/', {}, { query: { companyName: QueryParams.companyName } }),
    company: dynamicPage('[nameAndId]', by<Company>().nameAndId({ name: 'name', id: 'id' }), {
        settings: page('settings'),
        users: page('users', {
            user: dynamicPage('[userNameAndId]', by<CompanyUser>().personAndId({
                firstname: 'firstname',
                lastname: 'lastname',
                id: 'id',
            })),
        }),
    }),
})
