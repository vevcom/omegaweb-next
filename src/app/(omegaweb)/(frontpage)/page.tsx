import LoggedInLandingPage from './LoggedIn'
import LoggedOutLandingPage from './LoggedOut'
import ButtonLink from '@/components/UI/ButtonLink'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { frontpageCapabilities } from '@/capabilities/frontpage/capabilities'
import { frontpageServerCapabilities } from '@/capabilities/frontpage/serverCapabilities'
import { serverPage, withFallback } from '@/app/ServerPage'
import { companyServerCapabilities } from '@/capabilities/careers/companies/serverCapabilities'
import { versionsServerCapabilities } from '@/capabilities/versions/serverCapabilities'
import { appHref } from '@/lib/sites/href'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page } = serverPage({
    operation: async ({ searchParams }: PageOperationArgs) => {
        const [currentVersion, socialIcons, sponsors] = await Promise.all([
            withFallback(versionsServerCapabilities.readCurrent({}), null),
            withFallback(frontpageServerCapabilities.socialIcons.read({}), null),
            withFallback(companyServerCapabilities.readSponsors({}), []),
        ])
        return {
            frontpageVersion: QueryParams.frontpageVersion.decode(searchParams),
            footer: { currentVersion, socialIcons, sponsors },
        }
    },
    capabilities: () => ({
        editFrontpageParagraphs: { capability: frontpageCapabilities.cmsParagraphs.updateContent },
        editFrontpageImages: {
            capability: frontpageCapabilities.cmsImages.update,
            authorizerData: noImagePicked,
        },
    }),
    render: ({ data: { frontpageVersion, footer }, allowed, session }) => {
        if (!session.user) {
            return <LoggedOutLandingPage footer={footer} />
        }
        switch (frontpageVersion) {
            case 'logged-out':
                return (
                    <div className="relative">
                        <ButtonLink color="neutral" className="absolute top-2 right-2 z-2"
                            href={appHref(`/?${QueryParams.frontpageVersion.encodeUrl('logged-in')}`)}
                        >
                            <span className="text-neutral-content">Gå til innlogget forside</span>
                        </ButtonLink>
                        <LoggedOutLandingPage footer={footer} />
                    </div>
                )
            case 'logged-in':
            default:
                return (
                    <div className="relative">
                        {
                            (
                                allowed.editFrontpageParagraphs.authorized
                                || allowed.editFrontpageImages.authorized
                            ) && (
                                <ButtonLink color="neutral" className="absolute top-2 right-2 z-2"
                                    href={appHref(`/?${QueryParams.frontpageVersion.encodeUrl('logged-out')}`)}
                                >
                                    <span className="text-neutral-content">Gå til utlogget forside</span>
                                </ButtonLink>
                            )
                        }
                        <LoggedInLandingPage footer={footer} />
                    </div>
                )
        }
    },
})

export default page
