import { getCompany } from './getCompany'
import CompanyEvents from './CompanyEvents'
import CompanyJobAds from './CompanyJobAds'
import { readCompanyEvents } from './readCompanyEvents'
import { companyClientCapabilities } from '@/capabilities/careers/companies/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import SocialIcons, { socialIconsOnPageClassName } from '@/components/SocialIcons/SocialIcons'
import Image from '@/components/Image/Image'
import SiteLink from '@/components/SiteLink/SiteLink'
import { hrefOf } from '@/lib/sites/href'
import { jobAdServerCapabilities } from '@/capabilities/careers/jobAds/serverCapabilities'
import { companyRoutes } from '@/app/(careers)/career/companies/routes'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { runCapability } from '@/auth/authorizer/capabilities'
import { maxStatisticsPerRead } from '@/services/careers/jobAds/constants'
import { serverPage, withFallback } from '@/app/ServerPage'
import { careerLinks } from '@/app/(careers)/links'

const LOGO_WIDTH = 320

/** A company's own page: what it says about itself, its job ads and its events. */
const { page, generateMetadata } = serverPage({
    route: companyRoutes.company,
    operation: async ({ params, session }) => {
        const company = await getCompany(params.nameAndId.id)
        const [jobAds, eventsOfKinds] = await Promise.all([
            withFallback(
                jobAdServerCapabilities.readOfCompany({ params: { companyId: company.id } }),
                [],
                ['UNAUTHENTICATED', 'UNAUTHORIZED']
            ),
            readCompanyEvents(company.id),
        ])
        const readsStatistics = runCapability(session, { capability: jobAdCapabilities.readStatistics }).authorized
        const statistics = readsStatistics
            ? await jobAdServerCapabilities.readStatistics({
                params: { ids: jobAds.slice(0, maxStatisticsPerRead).map(jobAd => jobAd.id) },
            })
            : []
        return { company, jobAds, statistics, eventsOfKinds }
    },
    metadata: ({ company }) => ({
        title: company.name,
        link: careerLinks.company(company),
        description: company.description,
    }),
    render: ({ data: { company, jobAds, statistics, eventsOfKinds } }) => <>
        <section className="
            flex flex-row items-start gap-8 p-8 bg-base-200 border border-careers-line
            max-mobile:flex-col max-mobile:p-6
        ">
            {company.logoImage && (
                <div className="
                    shrink-0 w-48
                    max-mobile:w-40
                    [&>div]:w-full
                    [&_img]:h-auto [&_img]:object-contain
                    tone-light:[&_img]:invert tone-light:[&_img]:hue-rotate-180
                ">
                    <Image
                        image={company.logoImage}
                        alt={company.name}
                        width={LOGO_WIDTH}
                        hideCredit
                        hideCopyRight
                        disableLinkingToLicense
                    />
                </div>
            )}
            <div className="flex flex-col gap-4 text-m">
                {company.description && <p>{company.description}</p>}
                {company.website && (
                    <SiteLink href={hrefOf(company.website)} target="_blank" rel="noreferrer">
                        {company.website}
                    </SiteLink>
                )}
                {!company.description && !company.website && company.socialIcons.links.length === 0 && (
                    <p className="text-base-content/80">Bedriften har ikke lagt inn noe om seg selv ennå.</p>
                )}
                <SocialIcons
                    socialIcons={company.socialIcons}
                    owner={company.name}
                    capability={ClientCapabilities.bind(
                        ClientCapabilities.under(companyClientCapabilities, 'updateSocialIcons'),
                        { implementationParams: { companyId: company.id }, authorizerData: { companyId: company.id } },
                    )}
                    className={socialIconsOnPageClassName}
                />
            </div>
        </section>
        <CompanyJobAds jobAds={jobAds} statistics={statistics} />
        <CompanyEvents eventsOfKinds={eventsOfKinds} />
    </>,
})

export default page
export { generateMetadata }
