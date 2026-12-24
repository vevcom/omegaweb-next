import { siteRedirect } from '@/app/domainContextOfRequest'
import { serverPage } from '@/app/ServerPage'
import { docsServerCapabilities } from '@/capabilities/docs/serverCapabilities'
import { docsTabs } from '@/services/docs/constants'
import { docsHref } from '@/services/docs/docsHref'

/** `/docs` itself, which goes to the first tab. Without docs it is a 404. */
const { page } = serverPage({
    operation: async () => {
        await docsServerCapabilities.checkExist({})
        return siteRedirect(docsHref([docsTabs[0]]))
    },
    render: () => null,
})

export default page
