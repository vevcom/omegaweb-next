import { siteRedirect } from '@/app/domainContextOfRequest'
import { docsRoutes } from '@/app/(omegaweb)/docs/routes'
import { serverPage } from '@/app/ServerPage'
import { docsServerCapabilities } from '@/capabilities/docs/serverCapabilities'
import { docsTabs } from '@/services/docs/constants'

/** `/docs` itself, which goes to the first tab. Without docs it is a 404. */
const { page } = serverPage({
    route: docsRoutes.frontpage,
    operation: async () => {
        await docsServerCapabilities.checkExist({})
        return siteRedirect(docsRoutes.tab({ tab: docsTabs[0] }).node({ path: [] }))
    },
    render: () => null,
})

export default page
