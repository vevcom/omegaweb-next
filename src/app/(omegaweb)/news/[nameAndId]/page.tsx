import EditNews from './EditNews'
import { NewsArticleEditor } from './newsArticleEditor'
import CurrentNews from '@/app/(omegaweb)/news/CurrentNews'
import Article from '@/cms/Article/Article'
import { newsOperations } from '@/services/news/operations'
import SlideInOnView from '@/components/SlideInOnView/SlideInOnView'
import DraftBanner from '@/components/UI/DraftBanner'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { serverPage, withFallback } from '@/app/ServerPage'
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
        canEdit: {
            capability: newsCapabilities.article.update,
            authorizerData: { visibility: data.doubleLevelVisibility ?? EMPTY_VISIBILITY },
        },
    }),
    metadata: (data) => ({ title: data.news.article.name }),
    render: ({ data, capabilities }) => {
        const { news, doubleLevelVisibility } = data
        const visibility = doubleLevelVisibility ?? EMPTY_VISIBILITY

        return (
            <div className="flex flex-col gap-2">
                {!news.published && <DraftBanner>
                    Nyheten er ikke publisert. Bare de som administrerer den ser den. Publiser den nederst på siden.
                </DraftBanner>}
                <NewsArticleEditor
                    implementationParams={{ newsId: news.id }}
                    authorizerData={{ visibility }}
                    image={{ authorizerData: { visibility, linkedImageCollection: null } }}
                >
                    <Article
                        capabilities={capabilities}
                        articleClassName="bg-base-100 grow"
                        article={news.article}
                    />
                </NewsArticleEditor>
                <div className="bg-base-100 rounded-b-round border-t border-t-base-300">
                    <SlideInOnView>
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
                    </SlideInOnView>
                </div>
            </div>
        )
    },
})

export default page
export { generateMetadata }
