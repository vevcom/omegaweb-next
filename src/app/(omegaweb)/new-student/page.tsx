import { newStudentArticleClientCapabilities } from './newStudentArticleClientCapabilities'
import { newStudentOperations } from '@/services/newStudent/operations'
import Article from '@/cms/Article/Article'
import { Form } from '@/components/Form/Declared/BoundForm'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async () => newStudentOperations.read({}),
    metadata: () => ({ title: 'Ny student' }),
    render: ({ data: article }) => (
        <PageWrapper>
            <Article
                article={article}
                capabilities={Form.bind(newStudentArticleClientCapabilities, {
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
