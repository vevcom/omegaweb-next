import { NewStudentArticleEditor } from './newStudentEditor'
import { newStudentOperations } from '@/services/newStudent/operations'
import Article from '@/cms/Article/Article'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async () => newStudentOperations.read({}),
    metadata: () => ({ title: 'Ny student' }),
    render: ({ data: article }) => (
        <PageWrapper>
            <NewStudentArticleEditor image={{ authorizerData: { linkedImageCollection: null } }}>
                <Article
                    article={article}
                />
            </NewStudentArticleEditor>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
