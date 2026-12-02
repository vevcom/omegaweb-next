import CreateRevueGroup from './CreateRevueGroup'
import RevueSettings from './RevueSettings'
import { getRevue } from './getRevue'
import { RevueArticleEditor } from './revueArticleEditor'
import { revueLinks } from '@/app/(revue)/links'
import { revueCapabilities } from '@/capabilities/revue/capabilities'
import { revueGroupAuth } from '@/services/revue/groups/auth'
import { revueGroupOperations } from '@/services/revue/groups/operations'
import { groupTypesConfig } from '@/services/groups/constants'
import RevueCover from '@/app/(revue)/_components/RevueCover'
import Article from '@/components/Cms/Article/Article'
import ArticleName from '@/components/Cms/Article/ArticleName'
import CoverImageEditor from '@/components/Cms/Article/CoverImageEditor'
import CmsImageEditor from '@/components/Cms/CmsImage/CmsImageEditor'
import SiteLink from '@/components/SiteLink/SiteLink'
import { capabilitiesToJsObject } from '@/auth/authorizer/capabilities'
import { serverPage } from '@/app/ServerPage'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft, faArrowRight } from '@fortawesome/free-solid-svg-icons'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ year: string }>) => {
        const revue = await getRevue(params.year)
        return { revue, groups: await revueGroupOperations.readManyInRevue({ params: { revueId: revue.id } }) }
    },
    capabilities: () => ({
        canEdit: { capability: revueCapabilities.article.update },
        canCreateGroup: revueGroupAuth.create,
    }),
    metadata: ({ revue }) => ({ title: revue.name }),
    render: ({ data: { revue, groups }, capabilities }) => {
        const clientCapabilities = capabilitiesToJsObject({ canEdit: capabilities.canEdit })

        return (
            <div className="flex flex-col gap-8">
                <RevueArticleEditor
                    implementationParams={{ revueId: revue.id }}
                    image={{ authorizerData: { linkedImageCollection: null } }}
                >
                    <div className="flex flex-col gap-4">
                        <div className="flex justify-between items-center">
                            <SiteLink href={revueLinks.frontpage()} className="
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
                                <CoverImageEditor>
                                    <CmsImageEditor cmsImage={revue.article.coverImage} capabilities={clientCapabilities} />
                                </CoverImageEditor>
                            }
                        >
                            <div className="
                                [&_h1]:text-[clamp(2.25rem,7cqw,4.5rem)] [&_h1]:font-bold [&_h1]:leading-[1.05]
                                [&_h1]:text-balance [&_h1]:text-inherit [&_h1]:normal-case
                            ">
                                <ArticleName article={revue.article} capabilities={clientCapabilities} />
                            </div>
                        </RevueCover>
                    </div>
                    <Article
                        article={revue.article}
                        hideCoverImage
                        emptyTextOnlyInEditMode
                        articleClassName="empty:hidden"
                        capabilities={{ canEdit: capabilities.canEdit }}
                    />
                </RevueArticleEditor>
                {(groups.length > 0 || capabilities.canCreateGroup.authorized) && (
                    <section className="flex flex-col gap-6">
                        <h2 className="font-secondary text-xl">Grupper</h2>
                        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))] gap-4 list-none">
                            {groups.map(group => (
                                <li key={group.id}>
                                    <SiteLink
                                        href={revueLinks.revueGroup(revue, group)}
                                        className="
                                            group flex items-center gap-4 h-full p-5 rounded-round border-l-4
                                            border-accent bg-base-200 text-base-content no-underline transition-colors
                                            hover:bg-base-300 hover:no-underline
                                            focus-visible:outline-2 focus-visible:outline-offset-2
                                            focus-visible:outline-accent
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
                )}
            </div>
        )
    },
})

export default page
export { generateMetadata }

function memberCount(count: number) {
    if (count === 0) return 'Ingen medlemmer'
    return count === 1 ? '1 medlem' : `${count} medlemmer`
}
