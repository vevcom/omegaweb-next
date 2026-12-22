import { articleCategoryClientCapabilities } from '@/capabilities/articleCategories/clientCapabilities'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { serverPage } from '@/app/ServerPage'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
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
    metadata: (data) => ({ title: data.article.name }),
    render: ({ data }) => {
        const entry = { visibility: data.articleCategory.visibility }
        const image = { ...entry, ...noImagePicked }
        return (
            <div>
                <Article
                    coverImageClass="mobile:rounded-t-round! mobile:p-0!"
                    article={data.article}
                    capabilities={ClientCapabilities.bind(
                        ClientCapabilities.under(articleCategoryClientCapabilities, 'article'),
                        {
                            implementationParams: { articleCategoryId: data.articleCategory.id },
                            authorizerData: {
                                update: entry,
                                addSection: entry,
                                reorderSections: entry,
                                coverImage: image,
                                sections: {
                                    update: entry,
                                    addPart: entry,
                                    removePart: entry,
                                    cmsParagraph: entry,
                                    cmsImage: image,
                                    cmsLink: entry,
                                },
                            },
                        },
                    )}
                />
            </div>
        )
    },
})

export default page
export { generateMetadata }
