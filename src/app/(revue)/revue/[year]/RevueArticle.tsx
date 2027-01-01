import RevueSettings from './RevueSettings'
import { releaseText } from '@/app/(revue)/_lib/releaseText'
import { settingsOfRevue } from '@/app/(revue)/_lib/settingsOfRevue'
import { revueClientCapabilities } from '@/capabilities/revue/clientCapabilities'
import { revueYearRoutes } from '@/app/(revue)/revue/[year]/routes'
import RevueCover from '@/app/(revue)/_components/RevueCover'
import Article from '@/components/Cms/Article/Article'
import ArticleName from '@/components/Cms/Article/ArticleName'
import CmsImageEditorServer from '@/components/Cms/CmsImage/CmsImageEditorServer'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { RevueSettingsValues } from '@/app/(revue)/_lib/settingsOfRevue'
import type { ExpandedArticle } from '@/services/cms/articles/types'

type PropTypes = {
    revue: RevueSettingsValues & { released: boolean, article: ExpandedArticle },
}

/** A revue's own article, for those who may read it, under its cover and with its settings. */
export default function RevueArticle({ revue }: PropTypes) {
    const boundArticle = ClientCapabilities.bind(ClientCapabilities.under(revueClientCapabilities, 'article'), {
        implementationParams: { revueId: revue.id },
        authorizerData: noImagePickedInArticle,
    })

    return <>
        <div className="flex flex-col gap-4">
            <div className="flex justify-between items-center gap-4">
                {!revue.released && (
                    <p role="status" className="m-0 px-4 py-2 rounded-round bg-warning text-warning-content">
                        Revyen er ikke sluppet, og bare revyadministratorer ser denne siden. {releaseText(revue)}.{' '}
                        <SiteLink to={revueYearRoutes.revue(revue).teaser} className="text-inherit underline">
                            Til teaseren
                        </SiteLink>
                    </p>
                )}
                <div className="ml-auto">
                    <RevueSettings revue={settingsOfRevue(revue)} />
                </div>
            </div>
            <RevueCover
                image={revue.article.coverImage.image}
                year={revue.year}
                imageWidth={1100}
                className="min-h-[clamp(18rem,45vw,26rem)]"
                editor={
                    <CmsImageEditorServer
                        cmsImage={revue.article.coverImage}
                        capability={ClientCapabilities.under(boundArticle, 'coverImage')}
                    />
                }
            >
                <div className="
                    [&_h1]:text-[clamp(2.25rem,7cqw,4.5rem)] [&_h1]:font-bold [&_h1]:leading-[1.05] [&_h1]:text-balance
                    [&_h1]:text-inherit [&_h1]:normal-case
                ">
                    <ArticleName article={revue.article} capability={ClientCapabilities.under(boundArticle, 'update')} />
                </div>
            </RevueCover>
        </div>
        <Article
            article={revue.article}
            hideCoverImage
            emptyTextOnlyInEditMode
            articleClassName="empty:hidden"
            capabilities={boundArticle}
        />
    </>
}
