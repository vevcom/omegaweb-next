import Section from './Section'
import InfoBubbles from './InfoBubbles'
import {
    footerClassName,
    frontImgPartClassName,
    frontInfoClassName,
    frontInfoInnerClassName,
    omegamaiPartClassName,
    scrollDownClassName,
    taktlausePartClassName,
    wrapperClassName,
} from './frontpageClassNames'
import { frontpageClientCapabilities } from '@/capabilities/frontpage/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import ButtonLink from '@/components/UI/ButtonLink'
import { MazeMapLophtet } from '@/components/MazeMap/MazeMap'
import SocialIcons from '@/components/SocialIcons/SocialIcons'
import StandardImageServer from '@/components/Image/StandardImageServer'
import Footer from '@/components/Footer/Footer'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import SiteLink from '@/components/SiteLink/SiteLink'
import { newStudentRoutes } from '@/app/(omegaweb)/new-student/routes'
import { careerRoutes } from '@/app/(careers)/routes'
import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { signInHref } from '@/pageKits/auth/flowHrefs'
import { externalHref } from '@/lib/sites/href'
import { faAngleDown } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { PropTypes as FooterProps } from '@/components/Footer/Footer'

// Important flags: a button sets its own margin and padding at the same specificity.
const ctaLayout = 'w-full m-0! py-5! px-6!'

export default function LoggedOutLandingPage({ footer }: { footer: FooterProps }) {
    return (
        <div className={wrapperClassName}>
            <PageTitleSetter title="Sct. Omega Broderskab" />
            <div className={frontImgPartClassName}>
                <div className={frontInfoClassName(false)}>
                    <div className={frontInfoInnerClassName}>
                        <div className="
                            grid place-items-center p-8 rounded-full bg-radial-[circle] from-black/80 from-0%
                            to-transparent to-70% text-base-content
                        ">
                            <StandardImageServer
                                standardImage="LOGO_WHITE"
                                width={300}
                                tint="white"
                            />
                        </div>

                        <ButtonLink color="neutral" className={`
                            font-medium
                            ${ctaLayout}
                        `} href={signInHref(omegaAuthPages)}>Logg inn</ButtonLink>
                        <ButtonLink className={`
                            font-bold
                            ${ctaLayout}
                        `} to={newStudentRoutes.page}>Ny student</ButtonLink>
                        <ButtonLink color="neutral" className={`
                            font-medium
                            ${ctaLayout}
                        `} to={careerRoutes.frontpage} toMainDomainServingSite>For bedrifter</ButtonLink>

                        <SiteLink
                            className={scrollDownClassName}
                            href={externalHref('#firstSection')}
                            aria-label="Til innholdet"
                        >
                            <FontAwesomeIcon icon={faAngleDown} />
                        </SiteLink>
                    </div>
                </div>
                <Section
                    position="left"
                    specialCmsImage="FRONTPAGE_1"
                    specialCmsParagraph="FRONTPAGE_1"
                    specialCmsLink="FRONTPAGE_1"
                    imgWidth={450}
                    id="firstSection"
                >
                    {footer.socialIcons && (
                        <SocialIcons
                            socialIcons={footer.socialIcons}
                            owner="Omega"
                            capability={ClientCapabilities.under(
                                ClientCapabilities.under(frontpageClientCapabilities, 'socialIcons'),
                                'update',
                            )}
                            className="
                                mt-4
                                [&>a]:mr-2 [&>a]:text-base-content [&>a]:transition-colors [&>a]:duration-300
                                [&>a:hover]:text-primary
                            "
                        />
                    )}
                </Section>

                <InfoBubbles />
                <Section
                    position="right"
                    specialCmsImage="FRONTPAGE_2"
                    specialCmsParagraph="FRONTPAGE_2"
                    specialCmsLink="FRONTPAGE_2"
                    imgWidth={450}
                />

            </div>
            <div className={omegamaiPartClassName}>
                <Section
                    position="left"
                    specialCmsImage="FRONTPAGE_3"
                    specialCmsParagraph="FRONTPAGE_3"
                    specialCmsLink="FRONTPAGE_3"
                    imgWidth={760}
                />
                <Section
                    position="right"
                    specialCmsImage="FRONTPAGE_4"
                    specialCmsParagraph="FRONTPAGE_4"
                    specialCmsLink="FRONTPAGE_4"
                    imgWidth={1000}
                />

            </div>
            <div className={taktlausePartClassName}>
                <MazeMapLophtet height={'80vh'}/>
            </div>
            <div className={footerClassName}>
                <Footer {...footer} />
            </div>
        </div>
    )
}
