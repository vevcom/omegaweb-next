import EditJobAd from '@/components/JobAds/EditJobAd'
import { JobAdArticleEditor } from '@/components/JobAds/jobAdArticleEditor'
import Article from '@/components/Cms/Article/Article'
import CompanySelectionProvider from '@/contexts/CompanySelection'
import { CompanyPagingProvider } from '@/contexts/paging/CompanyPaging'
import Company from '@/components/Company/Company'
import Date from '@/components/Date/Date'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { jobAdType } from '@/services/careers/jobAds/constants'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { serverPage } from '@/app/ServerPage'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
    faCheckCircle,
    faClock,
    faLocationDot,
    faNewspaper,
    faSuitcase,
    faXmarkCircle
} from '@fortawesome/free-solid-svg-icons'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'
import type { PageOperationArgs } from '@/app/ServerPage'

/** One job ad, rendered under the config's path on both Omega's site and the career site. */
export const jobAdPage = (config: JobAdPagesConfig) => serverPage({
    operation: async ({ params }: PageOperationArgs<{ nameAndId: string }>) =>
        jobAdOperations.read({ params: { id: decodeVevenUriHandleError(params.nameAndId) } }),
    capabilities: () => ({
        canEdit: { capability: jobAdCapabilities.article.update },
    }),
    metadata: (jobAd) => ({ title: jobAd.article.name }),
    render: ({ data: jobAd, capabilities }) => (
        <div className="min-h-full flex flex-col">
            <main className="flex-[1_0_auto]">
                <JobAdArticleEditor
                    implementationParams={{ jobAdId: jobAd.id }}
                    image={{ authorizerData: { linkedImageCollection: null } }}
                >
                    <Article
                        capabilities={capabilities}
                        article={jobAd.article}
                        coverImageClass="rounded-round overflow-hidden mb-2"
                        sideBarClassName="
                            p-2 rounded-round ml-2 bg-base-100
                            max-mobile:ml-0 max-mobile:mt-2
                        "
                        articleClassName="bg-base-100 rounded-round"
                        sideBarContent={
                            <>
                                <ul
                                    className="
                                        flex flex-col gap-[1em]
                                        [&>li]:grid [&>li]:grid-cols-[40px_1fr] [&>li]:grid-rows-[auto_auto]
                                        [&>li_svg]:size-[20px]! [&>li_svg]:row-[1/3] [&>li_svg]:col-[1/2]
                                        [&>li_svg]:my-auto [&>li_svg]:ml-auto [&>li_svg]:mr-2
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
                                                : 'Denne jobbannonsen er arkivert'}
                                        </p>
                                    </li>
                                    <li>
                                        <FontAwesomeIcon icon={faClock} />
                                        <h3>Søknadsfrist</h3>
                                        {jobAd.rollingDueDate
                                            ?
                                            <p>Løpende frist</p>
                                            :
                                            <p>
                                                {jobAd.applicationDeadline ?
                                                    <Date date={jobAd.applicationDeadline} /> :
                                                    'Ingen søknadsfrist satt'
                                                }
                                            </p>
                                        }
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
                            </>
                        } />
                </JobAdArticleEditor>
            </main>
            <CompanyPagingProvider
                serverRenderedData={[]}
                startPage={{
                    page: 0,
                    pageSize: 10
                }}
                details={{ name: undefined }}
            >
                <CompanySelectionProvider company={jobAd.company}>
                    <EditJobAd jobAd={jobAd} config={config} />
                </CompanySelectionProvider>
            </CompanyPagingProvider>
        </div>

    ),
})
