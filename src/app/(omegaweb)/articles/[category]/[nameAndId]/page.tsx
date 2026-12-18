import { ArticleCategoryArticleEditor } from './articleCategoryArticleEditor'
import Article from '@/cms/Article/Article'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ category: string, nameAndId: string }>) => {
        const articleId = decodeVevenUriHandleError(params.nameAndId)
        const categoryName = decodeURIComponent(params.category)

        const [articleCategory, article] = await Promise.all([
            articleCategoryOperations.read({ params: { name: categoryName } }),
            articleCategoryOperations.readArticleInCategory({
                implementationParams: { articleCategoryName: categoryName },
                params: { articleId },
            }),
        ])

        return { articleCategory, article }
    },
    capabilities: (data) => ({
        edit: {
            capability: articleCategoryCapabilities.article.update,
            authorizerData: { visibility: data.articleCategory.visibility },
        },
    }),
    metadata: (data) => ({ title: data.article.name }),
    render: ({ data, allowed }) => (
        <div>
            <ArticleCategoryArticleEditor
                implementationParams={{ articleCategoryId: data.articleCategory.id }}
                authorizerData={{ visibility: data.articleCategory.visibility }}
                image={{ authorizerData: { visibility: data.articleCategory.visibility, linkedImageCollection: null } }}
            >
                <Article
                    allowed={allowed}
                    coverImageClass="mobile:rounded-t-round! mobile:p-0!"
                    article={data.article}
                />
            </ArticleCategoryArticleEditor>
        </div>
    ),
})

export default page
export { generateMetadata }
