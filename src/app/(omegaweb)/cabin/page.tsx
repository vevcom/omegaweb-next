import { cabinArticleClientCapabilities } from '@/capabilities/cabin/article/clientCapabilities'
import { cabinArticleServerCapabilities } from '@/capabilities/cabin/article/serverCapabilities'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { cabinRoutes } from '@/app/(omegaweb)/cabin/routes'
import { appHref } from '@/lib/sites/href'
import { serverPage } from '@/app/ServerPage'
import { firstTextOf } from '@/app/sharingMetadata'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'

const { page, generateMetadata } = serverPage({
    route: cabinRoutes.frontpage,
    operation: async () => cabinArticleServerCapabilities.read({}),
    metadata: article => ({
        title: 'Heutten',
        link: appHref('/cabin'),
        description: firstTextOf(article),
        kind: 'article',
        image: article.coverImage.image,
    }),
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
