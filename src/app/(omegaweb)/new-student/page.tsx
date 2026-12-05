import { newStudentArticleSubmitters } from './newStudentArticleSubmitters'
import { newStudentOperations } from '@/services/newStudent/operations'
import Article from '@/cms/Article/Article'
import { Form } from '@/components/Form/Declared/Form'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async () => newStudentOperations.read({}),
    metadata: () => ({ title: 'Ny student' }),
    render: ({ data: article }) => (
        <PageWrapper>
            <Article
                article={article}
                submitters={Form.boundSubmitters(newStudentArticleSubmitters, {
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
