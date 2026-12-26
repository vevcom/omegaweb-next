import LoggedInSection from './LoggedInSection'
import {
    footerClassName,
    frontImgPartClassName,
    frontInfoClassName,
    frontInfoInnerClassName,
    loggedInPartClassName,
    scrollDownClassName,
    wrapperClassName,
} from './frontpageClassNames'
import PromoBar from './PromoBar'
import EventCard from '@/app/_components/Event/EventCard'
import CountShownJobAds from '@/components/JobAds/CountShownJobAds'
import JobAd from '@/components/JobAds/JobAd'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { omegaJobAdPages } from '@/app/(omegaweb)/job-ads/config'
import NewsCard from '@/app/(omegaweb)/news/NewsCard'
import OmbulRow from '@/app/(omegaweb)/ombul/OmbulRow'
import OmegaquoteRow from '@/app/(omegaweb)/omegaquotes/OmegaquoteRow'
import StandardImageServer from '@/components/Image/StandardImageServer'
import { newsServerCapabilities } from '@/capabilities/news/serverCapabilities'
import { promoServerCapabilities } from '@/capabilities/promo/serverCapabilities'
import { jobAdServerCapabilities } from '@/capabilities/careers/jobAds/serverCapabilities'
import { eventServerCapabilities } from '@/capabilities/events/serverCapabilities'
import { ombulServerCapabilities } from '@/capabilities/ombul/serverCapabilities'
import { omegaquoteServerCapabilities } from '@/capabilities/omegaquotes/serverCapabilities'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import { omegaquoteCapabilities } from '@/capabilities/omegaquotes/capabilities'
import { withPageSession } from '@/app/ServerPage'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import Footer from '@/components/Footer/Footer'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import { omegaJobAdRoutes } from '@/app/(omegaweb)/job-ads/routes'
import { newsRoutes } from '@/app/(omegaweb)/news/routes'
import { ombulRoutes } from '@/app/(omegaweb)/ombul/routes'
import { omegaquoteRoutes } from '@/app/(omegaweb)/omegaquotes/routes'
import { omegaEventRoutes } from '@/app/(omegaweb)/events/routes'
import SiteLink from '@/components/SiteLink/SiteLink'
import { externalHref } from '@/lib/sites/href'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faAngleDown } from '@fortawesome/free-solid-svg-icons'
import type { PropTypes as FooterProps } from '@/components/Footer/Footer'

// ohma.pagePadding(): the promo bar and the islands share the same centred content width.
const pagePadding = 'w-full max-w-[1200px] mx-auto relative overflow-y-hidden'

export default async function LoggedInLandingPage({ footer }: { footer: FooterProps }) {
    const MAX_NUMBER_OF_ELEMENTS = 3

    const {
        promo, news, jobAds, events, ombuls, omegaquotes, allowed,
    } = await withPageSession(async (session) => {
        const [newsRead, jobAdsRead, eventsRead, promoRead] = await Promise.all([
            newsServerCapabilities.readCurrent({}),
            jobAdServerCapabilities.readActive({}),
            eventServerCapabilities.readManyCurrent({ params: { tags: null, kinds: omegaEventPages.config.kindsToShow } }),
            promoServerCapabilities.readActive({}),
        ])

        // Ombul and omegaquotes are membership permissions rather than default ones, so a logged
        // in user without them gets the islands left out entirely instead of an error page.
        const sessionAllowed = runCapabilities(session, {
            readOmbul: { capability: ombulCapabilities.readAll },
            readOmegaquotes: { capability: omegaquoteCapabilities.readPage },
        })
        const ombulsRead = sessionAllowed.readOmbul.authorized
            ? (await ombulServerCapabilities.readAll({})).slice(0, MAX_NUMBER_OF_ELEMENTS)
            : []

        const omegaquotesRead = sessionAllowed.readOmegaquotes.authorized
            ? await omegaquoteServerCapabilities.readPage({
                params: {
                    paging: {
                        page: {
                            pageSize: MAX_NUMBER_OF_ELEMENTS,
                            page: 0,
                            cursor: null,
                        },
                        details: undefined,
                    }
                }
            })
            : []

        return {
            promo: promoRead,
            news: newsRead.slice(0, MAX_NUMBER_OF_ELEMENTS),
            jobAds: jobAdsRead.slice(0, MAX_NUMBER_OF_ELEMENTS),
            events: eventsRead.slice(0, MAX_NUMBER_OF_ELEMENTS),
            ombuls: ombulsRead,
            omegaquotes: omegaquotesRead,
            allowed: sessionAllowed,
        }
    })

    return (
        <div className={wrapperClassName}>
            <PageTitleSetter title="Sct. Omega Broderskab" />
            <div className={frontImgPartClassName}>
                <div
                    className={frontInfoClassName(Boolean(promo))}
                >
                    <div className={frontInfoInnerClassName}>
                        <StandardImageServer
                            standardImage="LOGO_WHITE"
                            width={300}
                            tint="white"
                        />
                        <SiteLink
                            className={scrollDownClassName}
                            href={externalHref('#firstSection')}
                            aria-label="Til innholdet"
                        >
                            <FontAwesomeIcon icon={faAngleDown} />
                        </SiteLink>
                    </div>
                </div>
            </div>
            {promo && (
                <div className={pagePadding}>
                    <PromoBar promo={promo} />
                </div>
            )}
            <div id="firstSection" className={loggedInPartClassName}>
                <div className={pagePadding}>
                    <div className="flex flex-wrap items-start gap-2">
                        <LoggedInSection
                            title="Nyheter"
                            link={newsRoutes.list}
                            emptyMessage="Det er for tiden ingen nyheter"
                        >
                            {news.map((newsArticle, key) => (
                                <NewsCard key={key} news={newsArticle} />
                            ))}
                        </LoggedInSection>
                        <LoggedInSection
                            title="Hvad der hender"
                            link={omegaEventRoutes.list}
                            layout="rows"
                            span="half"
                            emptyMessage="Det er for tiden ingen kommende arrangementer"
                        >
                            {events.map((event, key) => (
                                <EventCard key={key} event={event} pages={omegaEventPages} />
                            ))}
                        </LoggedInSection>
                        <CountShownJobAds>
                            <LoggedInSection
                                title="Jobbannonser"
                                link={omegaJobAdRoutes.list}
                                layout="rows"
                                span="half"
                                emptyMessage="Det er for tiden ingen jobbannonser"
                            >
                                {jobAds.map((jobAd, key) => (
                                    <JobAd key={key} jobAd={jobAd} mount={omegaJobAdPages.mount} />
                                ))}
                            </LoggedInSection>
                        </CountShownJobAds>
                        {allowed.readOmbul.authorized && (
                            <LoggedInSection
                                title="Ombul"
                                link={ombulRoutes.list}
                                layout="rows"
                                span="half"
                                emptyMessage="Det er ingen ombuler å vise enda"
                            >
                                {ombuls.map(ombul => (
                                    <OmbulRow key={ombul.id} ombul={ombul} />
                                ))}
                            </LoggedInSection>
                        )}
                        {allowed.readOmegaquotes.authorized && (
                            <LoggedInSection
                                title="Omegaquotes"
                                link={omegaquoteRoutes.page}
                                layout="rows"
                                span="half"
                                emptyMessage="Det er ingen sitater å vise ennå"
                            >
                                {omegaquotes.map(quote => (
                                    <OmegaquoteRow key={quote.id} quote={quote} />
                                ))}
                            </LoggedInSection>
                        )}
                        {/* Images section doesnt really fit for the logged in landing page.
                        <LoggedInSection title="Bilder" link="/image-collections">
                            Her kan man kanskje vise noen bilder ellerno
                        </LoggedInSection>
                        */}
                    </div>
                </div>
            </div>
            <div className={footerClassName}>
                <Footer {...footer} />
            </div>
        </div>
    )
}
