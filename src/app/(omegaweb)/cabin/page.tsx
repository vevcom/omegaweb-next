import { cabinArticleClientCapabilities } from '@/capabilities/cabin/article/clientCapabilities'
import { cabinArticleServerCapabilities } from '@/capabilities/cabin/article/serverCapabilities'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { appHref } from '@/lib/sites/href'
import { serverPage } from '@/app/ServerPage'
import { articleSharingMetadata } from '@/app/sharingMetadata'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'

const { page, generateMetadata } = serverPage({
    operation: async () => cabinArticleServerCapabilities.read({}),
    metadata: article => articleSharingMetadata({ ...article, name: 'Heutten' }, appHref('/cabin')),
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
