import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import Article from '@/components/Cms/Article/Article'
import { articleAuthorizerData } from '@/components/Cms/Article/articleAuthorizerData'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: committeeRoutes.committee.about,
    operation: async ({ params }) => {
        const committee = await getCommittee(params.shortName)
        const article = await committeeServerCapabilities.readArticle({ params: { shortName: committee.shortName } })
        return { article, committee }
    },
    render: ({ data: { article, committee } }) => (
        <div className="min-h-[500px]">
            <Article
                article={article}
                hideCoverImage
                noMargin
                capabilities={ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'article'), {
                    implementationParams: { shortName: committee.shortName },
                    authorizerData: articleAuthorizerData({
                        groupId: committee.groupId,
                        pensioned: committee.group.pensioned,
                    }),
                })}
            />
        </div>
    ),
})

export default page
export { generateMetadata }
