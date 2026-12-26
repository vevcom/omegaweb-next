import { newStudentClientCapabilities } from '@/capabilities/newStudent/clientCapabilities'
import { newStudentServerCapabilities } from '@/capabilities/newStudent/serverCapabilities'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { appHref } from '@/lib/sites/href'
import { serverPage } from '@/app/ServerPage'
import { articleSharingMetadata } from '@/app/sharingMetadata'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'

const { page, generateMetadata } = serverPage({
    operation: async () => newStudentServerCapabilities.read({}),
    metadata: article => articleSharingMetadata({ ...article, name: 'Ny student' }, appHref('/new-student')),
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
