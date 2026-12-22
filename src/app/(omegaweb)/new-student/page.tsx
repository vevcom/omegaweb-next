import { newStudentClientCapabilities } from '@/capabilities/newStudent/clientCapabilities'
import { newStudentOperations } from '@/services/newStudent/operations'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'

const { page, generateMetadata } = serverPage({
    operation: async () => newStudentOperations.read({}),
    metadata: () => ({ title: 'Ny student' }),
    render: ({ data: article }) => (
        <PageWrapper>
            <Article
                article={article}
                capabilities={ClientCapabilities.bind(ClientCapabilities.under(newStudentClientCapabilities, 'article'), {
                    authorizerData: noImagePickedInArticle,
                })}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
