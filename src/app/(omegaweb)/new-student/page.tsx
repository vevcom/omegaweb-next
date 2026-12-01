import { NewStudentArticleEditor } from './newStudentEditor'
import { newStudentOperations } from '@/services/newStudent/operations'
import Article from '@/cms/Article/Article'
import { newStudentCapabilities } from '@/capabilities/newStudent/capabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async () => newStudentOperations.read({}),
    capabilities: () => ({
        canEdit: { capability: newStudentCapabilities.article.update },
    }),
    metadata: () => ({ title: 'Ny student' }),
    render: ({ data: article, capabilities }) => (
        <PageWrapper>
            <NewStudentArticleEditor image={{ authorizerData: { linkedImageCollection: null } }}>
                <Article
                    article={article}
                    capabilities={capabilities}
                />
            </NewStudentArticleEditor>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
