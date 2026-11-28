import EditNews from './EditNews'
import CurrentNews from '@/app/(omegaweb)/news/CurrentNews'
import Article from '@/cms/Article/Article'
import {
    updateNewsArticleAction,
    updateNewsArticleAddSectionAction,
    updateNewsArticleCmsImageAction,
    updateNewsArticleCmsLinkAction,
    updateNewsArticleCmsParagraphAction,
    updateNewsArticleCoverImageAction,
    updateNewsArticleReorderSectionsAction,
    updateNewsArticleSectionAction,
    updateNewsArticleSectionsAddPartAction,
    updateNewsArticleSectionsRemovePartAction
} from '@/services/news/actions'
import { newsOperations } from '@/services/news/operations'
import SlideInOnView from '@/components/SlideInOnView/SlideInOnView'
import DraftBanner from '@/components/UI/DraftBanner'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { configureAction } from '@/services/configureAction'
import { newsAuth } from '@/services/news/auth'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { serverPage, withFallback } from '@/app/ServerPage'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ nameAndId: string }>) => {
        const news = await newsOperations.read({
            params: { id: decodeVevenUriHandleError(params.nameAndId) },
        })

        // Readable only by those who administrate the news article - a visitor without that
        // access simply gets no editing tools.
        const doubleLevelVisibility = await withFallback(
            newsOperations.visibility.readDoubleLevelMatrix({ params: { id: news.id } }),
            null
        )

        return { news, doubleLevelVisibility }
    },
    capabilities: (data) => ({
        canEdit: newsAuth.updateArticle.data({
            visibility: data.doubleLevelVisibility ?? EMPTY_VISIBILITY
        }),
        canUpdateRegularVisibility: newsAuth.updateRegularLevel.data({
            visibility: data.doubleLevelVisibility ?? EMPTY_VISIBILITY
        }),
        canUpdateAdminVisibility: newsAuth.updateAdminLevel.data({
            visibility: data.doubleLevelVisibility ?? EMPTY_VISIBILITY
        }),
    }),
    metadata: (data) => ({ title: data.news.article.name }),
    render: ({ data, capabilities }) => {
        const { news, doubleLevelVisibility } = data

        return (
            <div className="flex flex-col gap-2">
                {!news.published && <DraftBanner>
                    Nyheten er ikke publisert. Bare de som administrerer den ser den. Publiser den nederst på siden.
                </DraftBanner>}
                <Article
                    capabilities={{ canEdit: capabilities.canEdit }}
                    articleClassName="bg-base-100 grow"
                    article={news.article}
                    actions={{
                        updateArticleAction: configureAction(
                            updateNewsArticleAction,
                            { implementationParams: { newsId: news.id } }
                        ),
                        updateCoverImageAction: configureAction(
                            updateNewsArticleCoverImageAction,
                            { implementationParams: { newsId: news.id } }
                        ),
                        addSectionToArticleAction: configureAction(
                            updateNewsArticleAddSectionAction,
                            { implementationParams: { newsId: news.id } }
                        ),
                        reorderArticleSectionsAction: configureAction(
                            updateNewsArticleReorderSectionsAction,
                            { implementationParams: { newsId: news.id } }
                        ),
                        articleSections: {
                            updateCmsParagraph: configureAction(
                                updateNewsArticleCmsParagraphAction,
                                { implementationParams: { newsId: news.id } }
                            ),
                            updateCmsImage: configureAction(
                                updateNewsArticleCmsImageAction,
                                { implementationParams: { newsId: news.id } }
                            ),
                            updateCmsLink: configureAction(
                                updateNewsArticleCmsLinkAction,
                                { implementationParams: { newsId: news.id } }
                            ),
                            updateArticleSection: configureAction(
                                updateNewsArticleSectionAction,
                                { implementationParams: { newsId: news.id } }
                            ),
                            addPartToArticleSection: configureAction(
                                updateNewsArticleSectionsAddPartAction,
                                { implementationParams: { newsId: news.id } }
                            ),
                            removePartFromArticleSection: configureAction(
                                updateNewsArticleSectionsRemovePartAction,
                                { implementationParams: { newsId: news.id } }
                            )
                        }
                    }}
                />
                <div className="bg-base-100 rounded-b-round border-t border-t-base-300">
                    <SlideInOnView>
                        <WithGroups
                            when={doubleLevelVisibility !== null && (
                                capabilities.canUpdateRegularVisibility.authorized
                                || capabilities.canUpdateAdminVisibility.authorized
                            )}
                            fallback={<Skeleton className="h-80 w-full" />}
                        >
                            <EditNews news={news} doubleLevelVisibility={doubleLevelVisibility}>
                                <div className="
                                    bg-base-100 rounded-b-round overflow-y-auto flex flex-col p-4 min-h-[80px]
                                    [&>div>*]:flex-[0_0_min(75%,300px)]
                                ">
                                    <h1>Flere nyheter</h1>
                                    <div className="flex overflow-x-auto gap-2">
                                        <CurrentNews not={news.id} />
                                    </div>
                                </div>
                            </EditNews>
                        </WithGroups>
                    </SlideInOnView>
                </div>
            </div>
        )
    },
})

export default page
export { generateMetadata }
