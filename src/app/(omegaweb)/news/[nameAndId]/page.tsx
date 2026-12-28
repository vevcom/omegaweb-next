import EditNews from './EditNews'
import NewsVisibilityAdmin from './NewsVisibilityAdmin'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import CurrentNews from '@/app/(omegaweb)/news/CurrentNews'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { newsServerCapabilities } from '@/capabilities/news/serverCapabilities'
import SlideInOnView from '@/components/SlideInOnView/SlideInOnView'
import DraftBanner from '@/components/UI/DraftBanner'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { serverPage, withFallback } from '@/app/ServerPage'
import { firstTextOf } from '@/app/sharingMetadata'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { articleAuthorizerData } from '@/components/Cms/Article/articleAuthorizerData'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ nameAndId: string }>) => {
        const news = await newsServerCapabilities.read({
            params: { id: decodeVevenUriHandleError(params.nameAndId) },
        })

        // Readable only by those who administrate the news article - a visitor without that
        // access simply gets no editing tools.
        const doubleLevelVisibility = await withFallback(
            newsServerCapabilities.visibility.readDoubleLevelMatrix({ implementationParams: { id: news.id } }),
            null
        )

        return { news, doubleLevelVisibility }
    },
    capabilities: ({ doubleLevelVisibility }) => ({
        updateRegularVisibility: {
            capability: newsCapabilities.visibility.updateRegularLevel,
            authorizerData: { visibility: doubleLevelVisibility ?? EMPTY_VISIBILITY },
        },
        updateAdminVisibility: {
            capability: newsCapabilities.visibility.updateAdminLevel,
            authorizerData: { visibility: doubleLevelVisibility ?? EMPTY_VISIBILITY },
        },
    }),
    metadata: ({ news }) => ({
        title: news.article.name,
        link: omegaLinks.news({ articleName: news.article.name, id: news.id }),
        description: news.description || firstTextOf(news.article),
        kind: 'article',
        image: news.article.coverImage.image,
    }),
    render: ({ data, allowed }) => {
        const { news, doubleLevelVisibility } = data
        const visibility = doubleLevelVisibility ?? EMPTY_VISIBILITY

        // The editors are bound to doubleLevelVisibility rather than its fallback on purpose:
        // saving the fallback would overwrite the real requirements with fabricated ones.
        const visibilityEditors = doubleLevelVisibility && (
            <WithGroups
                when={allowed.updateRegularVisibility.authorized || allowed.updateAdminVisibility.authorized}
                fallback={<Skeleton className="
                    h-[28rem] w-full
                    max-mobile:h-[35rem]
                " />}
            >
                <NewsVisibilityAdmin news={news} doubleLevelVisibility={doubleLevelVisibility} />
            </WithGroups>
        )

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
                        authorizerData: articleAuthorizerData({ visibility }),
                    })}
                />
                <div className="bg-base-100 rounded-b-round border-t border-t-base-300">
                    <SlideInOnView>
                        <EditNews
                            news={news}
                            doubleLevelVisibility={doubleLevelVisibility}
                            visibilityEditors={visibilityEditors}
                        >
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
