import EditNews from './EditNews'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import CurrentNews from '@/app/(omegaweb)/news/CurrentNews'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { newsOperations } from '@/services/news/operations'
import SlideInOnView from '@/components/SlideInOnView/SlideInOnView'
import DraftBanner from '@/components/UI/DraftBanner'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { serverPage, withFallback } from '@/app/ServerPage'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ nameAndId: string }>) => {
        const news = await newsOperations.read({
            params: { id: decodeVevenUriHandleError(params.nameAndId) },
        })

        // Readable only by those who administrate the news article - a visitor without that
        // access simply gets no editing tools.
        const doubleLevelVisibility = await withFallback(
            newsOperations.visibility.readDoubleLevelMatrix({ implementationParams: { id: news.id } }),
            null
        )

        return { news, doubleLevelVisibility }
    },
    metadata: (data) => ({ title: data.news.article.name }),
    render: ({ data }) => {
        const { news, doubleLevelVisibility } = data
        const visibility = doubleLevelVisibility ?? EMPTY_VISIBILITY
        const entry = { visibility }
        const image = { visibility, ...noImagePicked }

        return (
            <div className="flex flex-col gap-2">
                {!news.published && <DraftBanner>
                    Nyheten er ikke publisert. Bare de som administrerer den ser den. Publiser den nederst på siden.
                </DraftBanner>}
                <Article
                    articleClassName="bg-base-100 grow"
                    article={news.article}
                    capabilities={ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'article'), {
                        implementationParams: { newsId: news.id },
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
                    })}
                />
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
