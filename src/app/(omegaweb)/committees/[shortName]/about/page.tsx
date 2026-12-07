import { committeeArticleClientCapabilities } from './committeeArticleClientCapabilities'
import { committeeOperations } from '@/services/groups/committees/operations'
import Article from '@/components/Cms/Article/Article'
import { Form } from '@/components/Form/Declared/BoundForm'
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
        const image = { ...entry, linkedImageCollection: null }
        return (
            <div className="min-h-[500px]">
                <Article
                    article={article}
                    hideCoverImage
                    noMargin
                    capabilities={Form.bind(committeeArticleClientCapabilities, {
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
