import FooterSponsors from './FooterSponsors'
import { frontpageClientCapabilities } from '@/capabilities/frontpage/clientCapabilities'
import SocialIcons from '@/components/SocialIcons/SocialIcons'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import StandardImageServer from '@/components/Image/StandardImageServer'
import { docsRoutes } from '@/app/(omegaweb)/docs/routes'
import { omegaTermsRoutes } from '@/app/(omegaweb)/terms/routes'
import { versionRoutes } from '@/app/(omegaweb)/versions/routes'
import SiteLink from '@/components/SiteLink/SiteLink'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import type { OwnedSocialIcons } from '@/services/socialIcons/types'
import type { SponsorCompany } from '@/services/careers/companies/types'

export type PropTypes = {
    /** The version of the site that runs, or null where none is known. */
    currentVersion: { version: string } | null,
    /** The social icons, or null where they could not be read. */
    socialIcons: OwnedSocialIcons | null,
    sponsors: SponsorCompany[],
}

// On mobile every column of the footer stacks and centres.
const mobileColumnClassName = `
    max-mobile:flex-[0_1_auto] max-mobile:max-w-full max-mobile:p-0 max-mobile:mt-10 max-mobile:flex max-mobile:flex-col
    max-mobile:items-center
`

const infoClassName = `
    flex-[1_1_calc(28*var(--gap))] pl-4 border-l border-base-300
    [&>*:first-child]:text-primary [&>*:first-child]:font-medium [&>*:first-child]:text-l
    [&_a]:no-underline [&_a]:text-base-content
    [&_a:hover]:underline
    max-mobile:flex-[1_1_0] max-mobile:border-l-0 max-mobile:pl-0
    max-mobile:[&:not(:first-child)]:mt-10
`

function Footer({ currentVersion, socialIcons, sponsors }: PropTypes) {
    const emailDomain = DomainContext.mailDomainOf(Site.root)

    return (
        <footer className="
            font-light bg-base-100 text-base-content flex flex-wrap rounded-round py-20
            px-[clamp(calc(2*var(--gap)),5vw,calc(20*var(--gap)))]
            [&_p]:mb-2 [&_p]:leading-[1.7em]
            max-mobile:pt-2 max-mobile:px-4 max-mobile:pb-8 max-mobile:flex-col max-mobile:items-center
            max-mobile:[&_p]:text-center max-mobile:[&_p]:max-w-[400px]
        ">
            <div className={`
                flex-[2_1_calc(40*var(--gap))] pl-0 pr-10
                ${mobileColumnClassName}
            `}>
                <StandardImageServer
                    standardImage="LOGO_WHITE_TEXT"
                    className="
                        block max-w-full
                        [&>*]:max-w-full
                    "
                    width={350}
                    tint="var(--color-base-content)"
                    tintAspectRatio={1657.3333 / 210.66667}
                />
                <p className="text-base-content">
                Linjeforeningen for Elektronisk systemdesign
                og innovasjon (MTELSYS) og Kybernetikk og
                robotikk (MTTK) ved Norges teknisk-naturvitenskapelige universitet (NTNU)
                </p>
                <p className="text-base-content">Org.nr. 890 384 692</p>
                <p>
                    <SiteLink to={omegaTermsRoutes.page} className="
                        text-base-content no-underline
                        hover:underline
                    ">Vilkår og personvern</SiteLink>
                </p>
                <p>
                    <SiteLink to={docsRoutes.frontpage} className="
                        text-base-content no-underline
                        hover:underline
                    ">Dokumentasjon</SiteLink>
                </p>
                {currentVersion && (
                    <p>
                        <SiteLink to={versionRoutes.page.hash(currentVersion.version)} className="
                            text-base-content no-underline
                            hover:underline
                        ">Versjon {currentVersion.version}</SiteLink>
                    </p>
                )}
                <div>
                    <div className="
                        flex justify-start
                        max-mobile:justify-center
                        [&_a>*]:text-primary [&_a>*]:p-2 [&_a>*]:size-[30px]
                        [&_a>*:hover]:text-primary [&_a>*:hover]:cursor-pointer
                        [&_a>*>*:first-child]:pl-0
                    ">
                        {socialIcons && (
                            <SocialIcons
                                socialIcons={socialIcons}
                                owner="Omega"
                                capability={ClientCapabilities.under(
                                    ClientCapabilities.under(frontpageClientCapabilities, 'socialIcons'),
                                    'update',
                                )}
                                className="
                                    flex flex-wrap
                                    max-mobile:justify-center
                                "
                            />
                        )}
                    </div>
                </div>
            </div>
            <div className={`
                flex-[2_1_calc(61*var(--gap))] flex flex-wrap gap-y-4 gap-x-10 p-0
                ${mobileColumnClassName}
                max-mobile:w-full max-mobile:gap-0
            `}>
                <div className={infoClassName}>
                    <p className="text-base-content">Kontakt:</p>
                    <p className="text-base-content">Bedrift: <a href="mailto:post@contactor.no">post@contactor.no</a></p>
                    <p>Teknisk: <a href={`mailto:vevcom@${emailDomain}`}>vevcom@{emailDomain}</a></p>
                    <p>PR: <a href={`mailto:blaest@${emailDomain}`}>blaest@{emailDomain}</a></p>
                    <p className="text-base-content">Annet: <a href={`mailto:hs@${emailDomain}`}>hs@{emailDomain}</a></p>
                    <p className="text-base-content">Tlf: <a href="tel:73594211">73 59 42 11</a></p>
                </div>
                <div className={infoClassName}>
                    <p className="text-base-content">Adresse:</p>
                    <p className="text-base-content">Sct. Omega Broderskab</p>
                    <p className="text-base-content">NTNU Gløshaugen</p>
                    <p className="text-base-content">Elektrobygget</p>
                    <p className="text-base-content">7491 Trondheim</p>
                </div>
            </div>
            <div className={`
                flex-[1_1_calc(30*var(--gap))] pr-10 pl-4 flex justify-center items-center
                ${mobileColumnClassName}
            `}>
                <FooterSponsors sponsors={sponsors} />
            </div>
        </footer>
    )
}

export default Footer
