import CreateRevueGroup from './CreateRevueGroup'
import RevueSettings from './RevueSettings'
import { getRevue } from './getRevue'
import { revueClientCapabilities } from '@/capabilities/revue/clientCapabilities'
import { revueYearRoutes } from '@/app/(revue)/revue/[year]/routes'
import { revueRoutes } from '@/app/(revue)/routes'
import { CreateRevueSubGroupSubmitter } from '@/app/(revue)/_components/RevueGroupSubmitters'
import { revueGroupServerCapabilities } from '@/capabilities/revue/groups/serverCapabilities'
import { groupTypesConfig } from '@/services/groups/constants'
import RevueCover from '@/app/(revue)/_components/RevueCover'
import Article from '@/components/Cms/Article/Article'
import ArticleName from '@/components/Cms/Article/ArticleName'
import CmsImageEditorServer from '@/components/Cms/CmsImage/CmsImageEditorServer'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'
import { Form } from '@/components/Form/Form'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import SiteLink from '@/components/SiteLink/SiteLink'
import { serverPage } from '@/app/ServerPage'
import { firstTextOf } from '@/app/sharingMetadata'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft, faArrowRight } from '@fortawesome/free-solid-svg-icons'

const { page, generateMetadata } = serverPage({
    route: revueYearRoutes.revue,
    operation: async ({ params }) => {
        const revue = await getRevue(params.year)
        return { revue, groups: await revueGroupServerCapabilities.readManyInRevue({ params: { revueId: revue.id } }) }
    },
    metadata: ({ revue }) => ({
        title: revue.article.name,
        link: revueYearRoutes.revue(revue).href,
        description: firstTextOf(revue.article),
        kind: 'article',
        image: revue.article.coverImage.image,
    }),
    render: ({ data: { revue, groups } }) => {
        const groupsSection = (
            <section className="flex flex-col gap-6">
                <h2 className="font-secondary text-xl">Grupper</h2>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))] gap-4 list-none">
                    {groups.map(group => (
                        <li key={group.id}>
                            <SiteLink
                                to={revueYearRoutes.revue(revue).group(group)}
                                className="
                                    group flex items-center gap-4 h-full p-5 rounded-round border-l-4 border-accent
                                    bg-base-200 text-base-content no-underline transition-colors
                                    hover:bg-base-300 hover:no-underline
                                    focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent
                                "
                            >
                                <span className="flex-1 min-w-0">
                                    <span className="block font-secondary text-l font-bold wrap-anywhere">
                                        {group.name}
                                    </span>
                                    <span className="block text-s text-base-content/80">
                                        {groupTypesConfig[group.type].name} · {memberCount(group.memberCount)}
                                    </span>
                                </span>
                                <FontAwesomeIcon icon={faArrowRight} className="
                                    size-[1em]! text-primary transition-transform
                                    group-hover:translate-x-1
                                " />
                            </SiteLink>
                        </li>
                    ))}
                    <li className="empty:hidden">
                        <CreateRevueGroup revue={revue} />
                    </li>
                </ul>
            </section>
        )

        const boundArticle = ClientCapabilities.bind(ClientCapabilities.under(revueClientCapabilities, 'article'), {
            implementationParams: { revueId: revue.id },
            authorizerData: noImagePickedInArticle,
        })

        return <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-4">
                <div className="flex justify-between items-center">
                    <SiteLink to={revueRoutes.frontpage} className="
                        inline-flex items-center gap-2 text-m
                        [&_svg]:size-[0.85em]!
                    ">
                        <FontAwesomeIcon icon={faArrowLeft} />
                        Alle revyer
                    </SiteLink>
                    <RevueSettings revue={revue} />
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
                        [&_h1]:text-[clamp(2.25rem,7cqw,4.5rem)] [&_h1]:font-bold [&_h1]:leading-[1.05]
                        [&_h1]:text-balance [&_h1]:text-inherit [&_h1]:normal-case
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
            {groups.length > 0
                ? groupsSection
                : <Form.Allowed submitter={CreateRevueSubGroupSubmitter}>{groupsSection}</Form.Allowed>}
        </div>
    },
})

export default page
export { generateMetadata }

function memberCount(count: number) {
    if (count === 0) return 'Ingen medlemmer'
    return count === 1 ? '1 medlem' : `${count} medlemmer`
}
