import RevueCountDown from './RevueCountDown'
import AllRevuesLink from '@/app/(revue)/revue/[year]/AllRevuesLink'
import RevueGroups from '@/app/(revue)/revue/[year]/RevueGroups'
import { getRevue } from '@/app/(revue)/revue/[year]/getRevue'
import { revueYearRoutes } from '@/app/(revue)/revue/[year]/routes'
import { releaseText } from '@/app/(revue)/_lib/releaseText'
import { revueTitleClassName } from '@/app/(revue)/_lib/revueClassNames'
import RevueCover from '@/app/(revue)/_components/RevueCover'
import { revueCapabilities } from '@/capabilities/revue/capabilities'
import { revueClientCapabilities } from '@/capabilities/revue/clientCapabilities'
import { revueServerCapabilities } from '@/capabilities/revue/serverCapabilities'
import { revueGroupServerCapabilities } from '@/capabilities/revue/groups/serverCapabilities'
import Article from '@/components/Cms/Article/Article'
import CmsImageEditorServer from '@/components/Cms/CmsImage/CmsImageEditorServer'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import ButtonLink from '@/components/UI/ButtonLink'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: revueYearRoutes.revue.teaser,
    operation: async ({ params }) => {
        const revue = await getRevue(params.year)
        const [article, groups] = await Promise.all([
            revueServerCapabilities.readTeaserArticle({ params }),
            revueGroupServerCapabilities.readManyInRevue({ params: { revueId: revue.id } }),
        ])
        return { revue, article, groups, renderedAt: new Date() }
    },
    capabilities: ({ revue }) => ({
        readRevue: {
            capability: revueCapabilities.readWithSecrets,
            authorizerData: { releaseTime: revue.releaseTime },
        },
    }),
    metadata: ({ revue }) => ({ title: `Teaser for ${revue.name}` }),
    render: ({ data: { revue, article, groups, renderedAt }, allowed }) => {
        const boundArticle = ClientCapabilities.bind(ClientCapabilities.under(revueClientCapabilities, 'teaserArticle'), {
            implementationParams: { revueId: revue.id },
            authorizerData: noImagePickedInArticle,
        })

        return <div className="flex flex-col gap-8">
            <AllRevuesLink />
            <RevueCover
                image={article.coverImage.image}
                year={revue.year}
                label="Teaser"
                imageWidth={1100}
                className="min-h-[clamp(18rem,45vw,26rem)]"
                editor={
                    <CmsImageEditorServer
                        cmsImage={article.coverImage}
                        capability={ClientCapabilities.under(boundArticle, 'coverImage')}
                    />
                }
            >
                <h1 className={revueTitleClassName}>{revue.name}</h1>
            </RevueCover>
            {!revue.released && <p className="m-0 text-l text-center">{releaseText(revue)}</p>}
            {revue.releaseTime && (
                <RevueCountDown
                    releaseTime={revue.releaseTime}
                    renderedAt={renderedAt}
                    released={revue.released}
                    revueHref={revueYearRoutes.revue(revue).href}
                />
            )}
            {allowed.readRevue.authorized && (
                <ButtonLink to={revueYearRoutes.revue(revue)} className="m-0 self-center">
                    {revue.released ? 'Til revyen' : 'Til revyens artikkel, som ikke er sluppet'}
                </ButtonLink>
            )}
            <Article
                article={article}
                hideCoverImage
                emptyTextOnlyInEditMode
                articleClassName="empty:hidden"
                capabilities={boundArticle}
            />
            <RevueGroups revue={revue} groups={groups} />
        </div>
    },
})

export default page
export { generateMetadata }
