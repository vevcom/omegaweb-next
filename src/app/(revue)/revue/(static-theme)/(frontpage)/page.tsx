import CreateRevue from './CreateRevue'
import { revueFrontpageClientCapabilities } from '@/capabilities/revue/frontpage/clientCapabilities'
import { revueMainLink } from '@/app/(revue)/_lib/revueMainLink'
import { revueFrontpageServerCapabilities } from '@/capabilities/revue/frontpage/serverCapabilities'
import { revueServerCapabilities } from '@/capabilities/revue/serverCapabilities'
import { revueGroupServerCapabilities } from '@/capabilities/revue/groups/serverCapabilities'
import RevueCover from '@/app/(revue)/_components/RevueCover'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import SiteLink from '@/components/SiteLink/SiteLink'
import { shownRevueThemeOf } from '@/app/(revue)/_lib/revueTheme'
import { revueRoutes } from '@/app/(revue)/routes'
import { serverPage, withFallback } from '@/app/ServerPage'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowRight } from '@fortawesome/free-solid-svg-icons'

const linkClassName = `
    group/cover block rounded-round no-underline
    hover:no-underline
    focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent
`

const { page, generateMetadata } = serverPage({
    route: revueRoutes.frontpage,
    operation: async () => ({
        article: await revueFrontpageServerCapabilities.mainRevueInfo.read({}),
        revues: await revueServerCapabilities.readMany({}),
        groupsForNewRevue: await withFallback(
            revueGroupServerCapabilities.readManyForNewRevue({}),
            null,
            ['UNAUTHENTICATED', 'UNAUTHORIZED'],
        ),
    }),
    // Absolute: the frontpage is the site, so the layout's template would read "Omegarevyen | Omegarevyen".
    metadata: () => ({ title: { absolute: 'Omegarevyen' } }),
    render: ({ data: { article, revues: [currentRevue, ...earlierRevues], groupsForNewRevue } }) => (
        <div className="flex flex-col gap-12">
            <CreateRevue groups={groupsForNewRevue} />
            {currentRevue && (
                <SiteLink
                    to={revueMainLink(currentRevue)}
                    className={linkClassName}
                >
                    <RevueCover
                        image={currentRevue.coverImage}
                        year={currentRevue.year}
                        label="Nyeste revy"
                        imageWidth={1100}
                        colors={shownRevueThemeOf(currentRevue)}
                        insideLink
                        className="min-h-[clamp(22rem,55vw,32rem)]"
                    >
                        <span className="
                            font-secondary text-[clamp(2.25rem,7cqw,4.5rem)] font-bold leading-[1.05] text-balance
                        ">
                            {currentRevue.name}
                        </span>
                        <span className="
                            inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-full bg-accent text-m font-semibold
                            text-accent-content
                        ">
                            {currentRevue.released ? 'Til revyen' : 'Til teaseren'}
                            <FontAwesomeIcon icon={faArrowRight} className="
                                size-[0.9em]! transition-transform
                                group-hover/cover:translate-x-1
                            " />
                        </span>
                    </RevueCover>
                </SiteLink>
            )}
            <Article
                article={article}
                coverImageClass="[&_h1]:normal-case"
                capabilities={ClientCapabilities.bind(
                    ClientCapabilities.under(
                        ClientCapabilities.under(revueFrontpageClientCapabilities, 'mainRevueInfo'),
                        'article',
                    ),
                    {
                        authorizerData: noImagePickedInArticle,
                    },
                )}
            />
            {earlierRevues.length > 0 && (
                <section className="flex flex-col gap-6">
                    <h2 className="font-secondary text-xl">Tidligere revyer</h2>
                    <ul className="
                        grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-4 list-none
                        mobile:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] mobile:gap-6
                    ">
                        {earlierRevues.map(revue => (
                            <li key={revue.id}>
                                <SiteLink
                                    to={revueMainLink(revue)}
                                    className={linkClassName}
                                >
                                    <RevueCover
                                        image={revue.coverImage}
                                        year={revue.year}
                                        imageWidth={360}
                                        colors={shownRevueThemeOf(revue)}
                                        insideLink
                                        className="
                                            aspect-[3/4] transition-transform duration-300
                                            group-hover/cover:-translate-y-1
                                        "
                                    >
                                        <span className="
                                            font-secondary text-[clamp(1.05rem,9cqw,1.6rem)] font-bold leading-tight
                                            text-balance
                                        ">
                                            {revue.name}
                                        </span>
                                    </RevueCover>
                                </SiteLink>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    ),
})

export default page
export { generateMetadata }
