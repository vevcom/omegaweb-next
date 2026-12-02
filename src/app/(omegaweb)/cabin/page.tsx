import { CabinArticleEditor } from './cabinArticleEditor'
import { cabinArticleOperations } from '@/services/cabin/article/operations'
import Article from '@/cms/Article/Article'
import { cabinArticleCapabilities } from '@/capabilities/cabin/article/capabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async () => cabinArticleOperations.read({}),
    capabilities: () => ({
        edit: { capability: cabinArticleCapabilities.article.update },
    }),
    metadata: () => ({ title: 'Heutten' }),
    render: ({ data: article, allowed }) => (
        <PageWrapper transparent hideTitle>
            <CabinArticleEditor image={{ authorizerData: { linkedImageCollection: null } }}>
                <Article
                    islands
                    article={article}
                    allowed={allowed}
                />
            </CabinArticleEditor>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
