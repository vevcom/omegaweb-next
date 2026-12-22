import { cabinArticleClientCapabilities } from '@/capabilities/cabin/article/clientCapabilities'
import { cabinArticleOperations } from '@/services/cabin/article/operations'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async () => cabinArticleOperations.read({}),
    metadata: () => ({ title: 'Heutten' }),
    render: ({ data: article }) => (
        <PageWrapper transparent hideTitle>
            <Article
                islands
                article={article}
                capabilities={ClientCapabilities.bind(ClientCapabilities.under(cabinArticleClientCapabilities, 'article'), {
                    authorizerData: {
                        coverImage: { linkedImageCollection: null },
                        sections: { cmsImage: { linkedImageCollection: null } },
                    },
                })}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
