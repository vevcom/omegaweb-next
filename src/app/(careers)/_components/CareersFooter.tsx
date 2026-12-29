import CareersWordmark from './CareersWordmark'
import { careersFrontpageClientCapabilities } from '@/capabilities/careers/frontpage/clientCapabilities'
import { companyLoginRoutes } from '@/app/(careers)/career/(company-auth)/company-login/routes'
import { omegaRoutes } from '@/app/(omegaweb)/routes'
import { CAREERS_SOCIALS } from '@/app/(careers)/_lib/careersSite'
import { cmsLinkTextClassName, innerClassName } from '@/app/(careers)/_lib/careersClassNames'
import SpecialCmsLink from '@/components/Cms/CmsLink/SpecialCmsLink'
import { careersFrontpageServerCapabilities } from '@/capabilities/careers/frontpage/serverCapabilities'
import SiteLink from '@/components/SiteLink/SiteLink'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFacebookSquare, faInstagram, faLinkedin } from '@fortawesome/free-brands-svg-icons'

type PropTypes = {
    showOmegaLink: boolean,
    /** Whether to offer the login of company users, which is for a visitor who is not signed in. */
    showCompanyLogin: boolean,
}

const headingClassName = 'mb-2 text-s font-semibold tracking-[0.1em] uppercase text-white'
const textClassName = 'text-white/80 text-m leading-[1.6]'

export default function CareersFooter({ showOmegaLink, showCompanyLogin }: PropTypes) {
    return (
        <footer className="mt-20 pb-[env(safe-area-inset-bottom)] bg-careers-navy">
            <div className={`
                ${innerClassName}
                py-16 grid grid-cols-[2fr_1fr_1fr] gap-10
                max-mobile:grid-cols-1
            `}>
                <div>
                    <CareersWordmark light />
                    <p className={`
                        ${textClassName}
                        max-w-[45ch] mt-4
                    `}>
                        Bedriftskomité for Omega, NTNU. Vi knytter næringslivet sammen med studentene ved
                        kybernetikk og robotikk og elektronisk systemdesign og innovasjon.
                    </p>
                    <div className="
                        flex gap-4 mt-6
                        [&_a]:text-[1.5em] [&_a]:text-white/80
                        [&_a:hover]:text-white
                        [&_svg]:text-inherit
                    ">
                        <SiteLink href={CAREERS_SOCIALS.facebook} target="_blank" aria-label="Contactor på Facebook">
                            <FontAwesomeIcon icon={faFacebookSquare} />
                        </SiteLink>
                        <SiteLink href={CAREERS_SOCIALS.linkedin} target="_blank" aria-label="Contactor på LinkedIn">
                            <FontAwesomeIcon icon={faLinkedin} />
                        </SiteLink>
                        <SiteLink href={CAREERS_SOCIALS.instagram} target="_blank" aria-label="Contactor på Instagram">
                            <FontAwesomeIcon icon={faInstagram} />
                        </SiteLink>
                    </div>
                </div>
                <div>
                    <h3 className={headingClassName}>Kontakt</h3>
                    <SpecialCmsLink
                        special="CAREER_CONTACT"
                        className={`
                            ${cmsLinkTextClassName}
                            [&>a]:text-white/80 [&>a]:text-m [&>a]:font-normal
                            [&>a:hover]:text-white
                        `}
                        readSpecialCmsLink={careersFrontpageServerCapabilities.cmsLinks.read}
                        capability={ClientCapabilities.under(
                            ClientCapabilities.under(careersFrontpageClientCapabilities, 'cmsLinks'),
                            'update',
                        )}
                    />
                </div>
                <div>
                    <h3 className={headingClassName}>Adresse</h3>
                    <p className={textClassName}>Contactor NTNU</p>
                    <p className={textClassName}>Høgskoleringen 1</p>
                    <p className={textClassName}>7034 Trondheim</p>
                </div>
            </div>
            <div className="border-t border-white/15">
                <div className={`
                    ${innerClassName}
                    flex justify-between gap-4 py-4
                `}>
                    <span className="text-s text-white/80">© Contactor NTNU</span>
                    {showCompanyLogin && (
                        <SiteLink to={companyLoginRoutes.page} servedOn="auth-domain" className="
                            text-s text-white/80
                            hover:text-white
                        ">Bedriftsinnlogging</SiteLink>
                    )}
                    {showOmegaLink && (
                        <SiteLink to={omegaRoutes.frontpage} toMainDomainServingSite className="
                            text-s text-white/80
                            hover:text-white
                        ">Til Omegaveven</SiteLink>
                    )}
                </div>
            </div>
        </footer>
    )
}
