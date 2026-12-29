import { newStudentClientCapabilities } from '@/capabilities/newStudent/clientCapabilities'
import { newStudentServerCapabilities } from '@/capabilities/newStudent/serverCapabilities'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { newStudentRoutes } from '@/app/(omegaweb)/new-student/routes'
import { serverPage } from '@/app/ServerPage'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'

const { page, generateMetadata } = serverPage({
    route: newStudentRoutes.page,
    operation: async () => newStudentServerCapabilities.read({}),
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
