import { articleCategoryClientCapabilities } from '@/capabilities/articleCategories/clientCapabilities'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { articleCategoryServerCapabilities } from '@/capabilities/articleCategories/serverCapabilities'
import { articleRoutes } from '@/app/(omegaweb)/articles/routes'
import { serverPage } from '@/app/ServerPage'
import { articleAuthorizerData } from '@/components/Cms/Article/articleAuthorizerData'

const { page, generateMetadata } = serverPage({
    route: articleRoutes.category.article,
    operation: async ({ params: { category, nameAndId } }) => {
        const [articleCategory, article] = await Promise.all([
            articleCategoryServerCapabilities.read({ params: { name: category } }),
            articleCategoryServerCapabilities.readArticleInCategory({
                implementationParams: { articleCategoryName: category },
                params: { articleId: nameAndId.id },
            }),
        ])

        return { articleCategory, article }
    },
    metadata: (data) => ({ title: data.article.name }),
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
