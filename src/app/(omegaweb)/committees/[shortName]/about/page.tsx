import { CommitteeArticleEditor } from './committeeArticleEditor'
import { committeeOperations } from '@/services/groups/committees/operations'
import { committeeAuth } from '@/services/groups/committees/auth'
import Article from '@/components/Cms/Article/Article'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ shortName: string }>) => {
        const committee = await getCommittee(params.shortName)
        const article = await committeeOperations.readArticle({ params: { shortName: committee.shortName } })
        return { article, committee }
    },
    capabilities: ({ committee }) => ({
        canEdit: committeeAuth.updateArticle.data({ groupId: committee.groupId, pensioned: committee.group.pensioned }),
    }),
    render: ({ data: { article, committee }, capabilities }) => (
        <div className="min-h-[500px]">
            <CommitteeArticleEditor
                implementationParams={{ shortName: committee.shortName }}
                authorizerData={{ groupId: committee.groupId, pensioned: committee.group.pensioned }}
                image={{
                    authorizerData: {
                        groupId: committee.groupId,
                        pensioned: committee.group.pensioned,
                        linkedImageCollection: null,
                    },
                }}
            >
                <Article
                    capabilities={capabilities}
                    article={article}
                    hideCoverImage
                    noMargin
                />
            </CommitteeArticleEditor>
        </div>
    ),
})

export default page
export { generateMetadata }
