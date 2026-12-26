import { articleCategoryClientCapabilities } from '@/capabilities/articleCategories/clientCapabilities'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { articleCategoryServerCapabilities } from '@/capabilities/articleCategories/serverCapabilities'
import { decodeVevenUriHandleError, formatVevenUri } from '@/lib/urlEncoding'
import { appHref } from '@/lib/sites/href'
import { serverPage } from '@/app/ServerPage'
import { articleSharingMetadata } from '@/app/sharingMetadata'
import { articleAuthorizerData } from '@/components/Cms/Article/articleAuthorizerData'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ category: string, nameAndId: string }>) => {
        const articleId = decodeVevenUriHandleError(params.nameAndId)
        const categoryName = decodeURIComponent(params.category)

        const [articleCategory, article] = await Promise.all([
            articleCategoryServerCapabilities.read({ params: { name: categoryName } }),
            articleCategoryServerCapabilities.readArticleInCategory({
                implementationParams: { articleCategoryName: categoryName },
                params: { articleId },
            }),
        ])

        return { articleCategory, article }
    },
    metadata: ({ articleCategory, article }) => articleSharingMetadata(
        article,
        appHref(`/articles/${encodeURIComponent(articleCategory.name)}/${formatVevenUri(article.name, article.id)}`),
    ),
    render: ({ data }) => (
        <div>
            <Article
                coverImageClass="mobile:rounded-t-round! mobile:p-0!"
                article={data.article}
                capabilities={ClientCapabilities.bind(
                    ClientCapabilities.under(articleCategoryClientCapabilities, 'article'),
                    {
                        implementationParams: { articleCategoryId: data.articleCategory.id },
                        authorizerData: articleAuthorizerData({ visibility: data.articleCategory.visibility }),
                    },
                )}
            />
        </div>
    ),
})

export default page
export { generateMetadata }
