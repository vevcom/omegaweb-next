import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import { committeeOperations } from '@/services/groups/committees/operations'
import Article from '@/components/Cms/Article/Article'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ shortName: string }>) => {
        const committee = await getCommittee(params.shortName)
        const article = await committeeOperations.readArticle({ params: { shortName: committee.shortName } })
        return { article, committee }
    },
    render: ({ data: { article, committee } }) => {
        const entry = { groupId: committee.groupId, pensioned: committee.group.pensioned }
        const image = { ...entry, ...noImagePicked }
        return (
            <div className="min-h-[500px]">
                <Article
                    article={article}
                    hideCoverImage
                    noMargin
                    capabilities={ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'article'), {
                        implementationParams: { shortName: committee.shortName },
                        authorizerData: {
                            update: entry,
                            addSection: entry,
                            reorderSections: entry,
                            coverImage: image,
                            sections: {
                                update: entry,
                                addPart: entry,
                                removePart: entry,
                                cmsParagraph: entry,
                                cmsImage: image,
                                cmsLink: entry,
                            },
                        },
                    })}
                />
            </div>
        )
    },
})

export default page
export { generateMetadata }
