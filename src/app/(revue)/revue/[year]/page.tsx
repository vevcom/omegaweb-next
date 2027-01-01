import AllRevuesLink from './AllRevuesLink'
import RevueArticle from './RevueArticle'
import RevueGroups from './RevueGroups'
import UnreleasedRevue from './UnreleasedRevue'
import { getRevue } from './getRevue'
import { revueYearRoutes } from '@/app/(revue)/revue/[year]/routes'
import { revueServerCapabilities } from '@/capabilities/revue/serverCapabilities'
import { revueGroupServerCapabilities } from '@/capabilities/revue/groups/serverCapabilities'
import { serverPage, withFallback } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: revueYearRoutes.revue,
    operation: async ({ params }) => {
        const shownRevue = await getRevue(params.year)
        const [readableRevue, groups] = await Promise.all([
            withFallback(
                revueServerCapabilities.readWithSecrets({ params }),
                null,
                ['UNAUTHENTICATED', 'UNAUTHORIZED'],
            ),
            revueGroupServerCapabilities.readManyInRevue({ params: { revueId: shownRevue.id } }),
        ])
        return { shownRevue, readableRevue, groups }
    },
    metadata: ({ shownRevue, readableRevue }) => ({ title: (readableRevue ?? shownRevue).name }),
    render: ({ data: { shownRevue, readableRevue, groups } }) => (
        <div className="flex flex-col gap-8">
            <AllRevuesLink />
            {readableRevue ? <RevueArticle revue={readableRevue} /> : <UnreleasedRevue revue={shownRevue} />}
            <RevueGroups revue={shownRevue} groups={groups} />
        </div>
    ),
})

export default page
export { generateMetadata }
