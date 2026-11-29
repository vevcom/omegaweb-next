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
import ButtonLink from '@/components/UI/ButtonLink'
import { MazeMapLophtet } from '@/components/MazeMap/MazeMap'
import SocialIcons from '@/components/SocialIcons/SocialIcons'
import StandardImageServer from '@/components/Image/StandardImageServer'
import { ServerSession } from '@/auth/session/ServerSession'
import { frontpageAuth } from '@/services/frontpage/auth'
import { frontpageCapabilities } from '@/capabilities/frontpage/capabilities'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import Footer from '@/components/Footer/Footer'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import SiteLink from '@/components/SiteLink/SiteLink'
import { omegaAuthLinks } from '@/app/(omegaweb)/(auth)/links'
import { careerLinks } from '@/app/(careers)/links'
import { appHref, externalHref } from '@/lib/sites/href'
import { faAngleDown } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'

// Important flags: a button sets its own margin and padding at the same specificity.
const ctaLayout = 'w-full m-0! py-5! px-6!'

export default async function LoggedOutLandingPage() {
    const session = await ServerSession.fromNextAuth()
    const capabilities = runCapabilities(session, {
        canEditSpecialCmsImage: {
            capability: frontpageCapabilities.cmsImages.update,
            authorizerData: { linkedImageCollection: null },
        },
        canEditSpecialCmsParagraph: frontpageAuth.cmsParagraphs.updateContent,
        canEditSpecialCmsLink: { capability: frontpageCapabilities.cmsLinks.update },
    })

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
                        `} href={omegaAuthLinks.login()}>Logg inn</ButtonLink>
                        <ButtonLink className={`
                            font-bold
                            ${ctaLayout}
                        `} href={appHref('/new-student')}>Ny student</ButtonLink>
                        <ButtonLink color="neutral" className={`
                            font-medium
                            ${ctaLayout}
                        `} href={careerLinks.frontpage()} toMainDomainServingSite>For bedrifter</ButtonLink>

                        <SiteLink className={scrollDownClassName} href={externalHref('#firstSection')}>
                            <FontAwesomeIcon icon={faAngleDown} />
                        </SiteLink>
                    </div>
                </div>
                <Section
                    capabilities={capabilities}
                    position="left"
                    specialCmsImage="FRONTPAGE_1"
                    specialCmsParagraph="FRONTPAGE_1"
                    specialCmsLink="FRONTPAGE_1"
                    imgWidth={450}
                    id="firstSection"
                >
                    <div className="
                        mt-4
                        [&>a]:mr-2 [&>a]:text-base-content [&>a]:transition-colors [&>a]:duration-300
                        [&>a:hover]:text-primary
                    ">
                        <SocialIcons />
                    </div>
                </Section>

                <InfoBubbles />
                <Section
                    capabilities={capabilities}
                    position="right"
                    specialCmsImage="FRONTPAGE_2"
                    specialCmsParagraph="FRONTPAGE_2"
                    specialCmsLink="FRONTPAGE_2"
                    imgWidth={450}
                />

            </div>
            <div className={omegamaiPartClassName}>
                <Section
                    capabilities={capabilities}
                    position="left"
                    specialCmsImage="FRONTPAGE_3"
                    specialCmsParagraph="FRONTPAGE_3"
                    specialCmsLink="FRONTPAGE_3"
                    imgWidth={760}
                />
                <Section
                    capabilities={capabilities}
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
                <Footer />
            </div>
        </div>
    )
}
