import CountOpenedJobAd from '@/components/JobAds/CountOpenedJobAd'
import EditJobAd from '@/components/JobAds/EditJobAd'
import JobAdStatisticsCard from '@/components/JobAds/JobAdStatisticsCard'
import JobPosting from '@/pageKits/jobAds/components/JobPosting'
import { jobAdClientCapabilities } from '@/capabilities/careers/jobAds/clientCapabilities'
import Article from '@/components/Cms/Article/Article'
import { noImagePickedInArticle } from '@/components/Cms/CmsImage/noImagePicked'
import CmsLink from '@/components/Cms/CmsLink/CmsLink'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import CompanySelectionProvider from '@/contexts/CompanySelection'
import { CompanyPaging } from '@/contexts/paging/CompanyPaging'
import { Paging } from '@/components/Paging/Paging'
import Company from '@/components/Company/Company'
import Date from '@/components/Date/Date'
import { jobAdServerCapabilities } from '@/capabilities/careers/jobAds/serverCapabilities'
import { runCapability } from '@/auth/authorizer/capabilities'
import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { jobAdLinks } from '@/pageKits/jobAds/links'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { jobAdDeadlineKind, jobAdType } from '@/services/careers/jobAds/constants'
import { displayDate } from '@/lib/dates/displayDate'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { serverPage } from '@/app/ServerPage'
import { firstTextOf } from '@/app/sharingMetadata'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
    faCheckCircle,
    faCircleInfo,
    faClock,
    faLocationDot,
    faNewspaper,
    faSuitcase,
    faXmarkCircle
} from '@fortawesome/free-solid-svg-icons'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { ExpandedJobAd } from '@/services/careers/jobAds/types'

/**
 * One job ad, rendered under the config's path on both Omega's site and the career site. The career site's is the
 * one search engines are given: both name its address, and it alone carries the ad as a JobPosting.
 */
export const jobAdPage = (config: JobAdPagesConfig) => serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ nameAndId: string }>) => {
        const id = decodeVevenUriHandleError(params.nameAndId)
        const jobAd = await jobAdServerCapabilities.read({ params: { id } })
        const readsLastActiveDay = runCapability(session, { capability: jobAdCapabilities.readLastActiveDay }).authorized
        const readsStatistics = runCapability(session, { capability: jobAdCapabilities.readStatistics }).authorized
        const [statistics] = readsStatistics ? await jobAdServerCapabilities.readStatistics({ params: { ids: [id] } }) : []
        return {
            jobAd,
            statistics,
            lastActiveDay: readsLastActiveDay
                ? await jobAdServerCapabilities.readLastActiveDay({ params: { id } })
                : null,
        }
    },
    metadata: ({ jobAd }) => ({
        title: jobAd.article.name,
        link: jobAdLinks(careerJobAdPages).jobAd({ articleName: jobAd.article.name, id: jobAd.id }),
        description: jobAd.description || firstTextOf(jobAd.article),
        kind: 'article',
        image: jobAd.article.coverImage.image,
        ...(!jobAd.active && { robots: { index: false } }),
    }),
    capabilities: () => ({
        updateApplyLink: { capability: jobAdCapabilities.updateApplyLink },
    }),
    render: ({ data: { jobAd, lastActiveDay, statistics }, allowed }) => (
        <div className="min-h-full flex flex-col">
            {config.site === careerJobAdPages.site && <JobPosting jobAd={jobAd} />}
            {jobAd.active && <CountOpenedJobAd jobAdId={jobAd.id} companyId={jobAd.companyId} />}
            <main className="flex-[1_0_auto]">
                {!jobAd.active && <InactiveNotice jobAd={jobAd} />}
                <Article
                    article={jobAd.article}
                    capabilities={ClientCapabilities.bind(ClientCapabilities.under(jobAdClientCapabilities, 'article'), {
                        implementationParams: { jobAdId: jobAd.id },
                        authorizerData: noImagePickedInArticle,
                    })}
                    fallbackCoverImage={jobAd.company.logoImage}
                    coverImageClass={`
                        rounded-round overflow-hidden mb-2
                        ${!jobAd.article.coverImage.image && jobAd.company.logoImage ? `
                            [&_img]:object-contain! [&_img]:pt-4 [&_img]:pb-20
                            tone-light:[&_img]:invert tone-light:[&_img]:hue-rotate-180
                        ` : ''}
                    `}
                    sideBarClassName="
                        p-2 rounded-round ml-2 bg-base-100
                        max-mobile:ml-0 max-mobile:mt-2
                    "
                    articleClassName="bg-base-100 rounded-round"
                    sideBarContent={
                        <>
                            {(allowed.updateApplyLink.authorized || canApplyTo(jobAd)) && (
                                <CmsLink
                                    cmsLink={jobAd.applyLink}
                                    capability={ClientCapabilities.bind(
                                        ClientCapabilities.under(jobAdClientCapabilities, 'updateApplyLink'),
                                        { implementationParams: { jobAdId: jobAd.id } },
                                    )}
                                    follow={ClientCapabilities.bind(
                                        ClientCapabilities.under(jobAdClientCapabilities, 'followApplyLink'),
                                        {
                                            implementationParams: { jobAdId: jobAd.id },
                                            authorizerData: { companyId: jobAd.companyId },
                                        },
                                    )}
                                    disabled={!canApplyTo(jobAd)}
                                    target="_blank"
                                    rel="noopener nofollow"
                                    color="primary"
                                    className="mb-4 h-14!"
                                />
                            )}
                            <ul
                                className="
                                    flex flex-col gap-[1em]
                                    [&>li]:grid [&>li]:grid-cols-[40px_1fr] [&>li]:grid-rows-[auto_auto]
                                    [&>li_svg]:size-[20px]! [&>li_svg]:row-[1/3] [&>li_svg]:col-[1/2] [&>li_svg]:my-auto
                                    [&>li_svg]:ml-auto [&>li_svg]:mr-2
                                "
                            >
                                <li>
                                    <FontAwesomeIcon icon={faSuitcase} />
                                    <h3>Stillingstype</h3>
                                    <p>{jobAdType[jobAd.type].label}</p>
                                </li>
                                <li>
                                    <FontAwesomeIcon icon={jobAd.active ? faCheckCircle : faXmarkCircle} />
                                    <h3>Status</h3>
                                    <p>
                                        {jobAd.active
                                            ? 'Denne jobbannonsen er aktiv'
                                            : 'Denne jobbannonsen er ikke lenger aktiv'}
                                    </p>
                                </li>
                                <li>
                                    <FontAwesomeIcon icon={faClock} />
                                    <h3>Søknadsfrist</h3>
                                    <p>
                                        {jobAd.deadlineKind === 'DATE' && jobAd.applicationDeadline
                                            ? displayDate(jobAd.applicationDeadline, false)
                                            : jobAdDeadlineKind[jobAd.deadlineKind].label}
                                    </p>
                                </li>
                                <li>
                                    <FontAwesomeIcon icon={faNewspaper} />
                                    <h3>Publisert</h3>
                                    <p>
                                        <Date date={jobAd.createdAt} />
                                    </p>
                                </li>
                                <li>
                                    <FontAwesomeIcon icon={faLocationDot} />
                                    <h3>Sted</h3>
                                    <p>{jobAd.location}</p>
                                </li>
                            </ul>
                            <div className="
                                mt-[2em]
                                [&>h2]:text-xl [&>h2]:mb-[1em]
                            ">
                                <h2>Arbeidsgiver</h2>
                                <Company
                                    disableEdit
                                    squareLogo={false}
                                    company={jobAd.company}
                                />
                            </div>
                            {statistics && <JobAdStatisticsCard statistics={statistics} />}
                        </>
                    } />
            </main>
            <Paging.Provider
                paging={CompanyPaging}
                serverRenderedData={[]}
                startPage={{
                    page: 0,
                    pageSize: 10
                }}
                details={{ name: undefined }}
            >
                <CompanySelectionProvider company={jobAd.company}>
                    <EditJobAd jobAd={jobAd} lastActiveDay={lastActiveDay} config={config} />
                </CompanySelectionProvider>
            </Paging.Provider>
        </div>

    ),
})

function canApplyTo({ active, applyLink }: ExpandedJobAd) {
    return active && applyLink.url !== ''
}

/** An ad archived early, or closed by the day only its editors know, is not said to have passed its deadline. */
function InactiveNotice({ jobAd }: { jobAd: ExpandedJobAd }) {
    return (
        <div role="status" className="
            flex items-center gap-3 mb-2 px-4 py-3 rounded-round border-2 border-warning bg-base-100 text-base-content
            font-medium
            [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-warning
        ">
            <FontAwesomeIcon icon={faCircleInfo} />
            <span>
                {jobAd.archived || jobAd.deadlineKind !== 'DATE'
                    ? 'Denne jobbannonsen er ikke lenger aktiv, så det går ikke an å søke på stillingen.'
                    : 'Søknadsfristen har gått ut, så det går ikke lenger an å søke på stillingen.'}
            </span>
        </div>
    )
}
