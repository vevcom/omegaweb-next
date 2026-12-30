import { cabinArticleClientCapabilities } from '@/capabilities/cabin/article/clientCapabilities'
import { cabinArticleServerCapabilities } from '@/capabilities/cabin/article/serverCapabilities'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { cabinRoutes } from '@/app/(omegaweb)/cabin/routes'
import { serverPage } from '@/app/ServerPage'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'

const { page, generateMetadata } = serverPage({
    route: cabinRoutes.frontpage,
    operation: async () => cabinArticleServerCapabilities.read({}),
    metadata: () => ({ title: 'Heutten' }),
    render: ({ data: article }) => (
        <PageWrapper transparent hideTitle>
            <Article
                islands
                article={article}
                capabilities={ClientCapabilities.bind(ClientCapabilities.under(cabinArticleClientCapabilities, 'article'), {
                    authorizerData: noImagePickedInArticle,
                })}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
