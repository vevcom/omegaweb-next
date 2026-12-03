import { CabinArticleEditor } from './cabinArticleEditor'
import { cabinArticleOperations } from '@/services/cabin/article/operations'
import Article from '@/cms/Article/Article'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async () => cabinArticleOperations.read({}),
    metadata: () => ({ title: 'Heutten' }),
    render: ({ data: article }) => (
        <PageWrapper transparent hideTitle>
            <CabinArticleEditor image={{ authorizerData: { linkedImageCollection: null } }}>
                <Article
                    islands
                    article={article}
                />
            </CabinArticleEditor>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
