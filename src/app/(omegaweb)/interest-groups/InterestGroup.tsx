import InterestGroupSettings from './InterestGroupSettings'
import { interestGroupClientCapabilities } from '@/capabilities/groups/interestGroups/clientCapabilities'
import ArticleSection from '@/components/Cms/ArticleSection/ArticleSection'
import { articleSectionAuthorizerData } from '@/components/Cms/ArticleSection/articleSectionAuthorizerData'
import SocialIcons, { socialIconsOnPageClassName } from '@/components/SocialIcons/SocialIcons'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import SiteLink from '@/components/SiteLink/SiteLink'
import { interestGroupRoutes } from '@/app/(omegaweb)/interest-groups/routes'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faGear } from '@fortawesome/free-solid-svg-icons'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'
import type { ExpandedInterestGroup } from '@/services/groups/interestGroups/types'

type PropTypes = {
    interestGroup: ExpandedInterestGroup
    allowed: AllowedCapabilities<
        | 'addMembers'
        | 'removeMembers'
        | 'setMemberAdmin'
        | 'setMemberTitle'
        | 'migrate'
        | 'pension'
    >
}

const administrateClassName = `
    text-primary p-2 size-[30px] ml-auto
    hover:text-[color-mix(in_srgb,var(--color-primary),black_10%)] hover:cursor-pointer
`

export default function InterestGroup({ interestGroup, allowed }: PropTypes) {
    const administrates = allowed.addMembers.authorized
        || allowed.removeMembers.authorized
        || allowed.setMemberAdmin.authorized
        || allowed.setMemberTitle.authorized
        || allowed.migrate.authorized
        || allowed.pension.authorized
    const group = { groupId: interestGroup.groupId, pensioned: interestGroup.group.pensioned }
    return (
        <div className="bg-base-100 rounded-round p-4">
            <div className="
                flex justify-between items-center gap-4
                [&_h2]:text-xl
            ">
                <h2>{interestGroup.name}</h2>
                {interestGroup.group.pensioned && (
                    <span className="
                        px-2 rounded-round border border-base-content/80 text-base-content/80 text-s whitespace-nowrap
                    ">
                        Pensjonert
                    </span>
                )}
                {administrates && (
                    <SiteLink
                        className={administrateClassName}
                        to={interestGroupRoutes.interestGroup(interestGroup)}
                        aria-label={`Administrer ${interestGroup.name}`}
                    >
                        <FontAwesomeIcon icon={faGear} />
                    </SiteLink>
                )}
                <InterestGroupSettings
                    interestGroupId={interestGroup.id}
                    interestGroupName={interestGroup.name}
                    groupId={interestGroup.groupId}
                    pensioned={interestGroup.group.pensioned}
                />
            </div>
            <ArticleSection
                key={interestGroup.id}
                articleSection={interestGroup.articleSection}
                imageFit="contain"
                capabilities={ClientCapabilities.bind(
                    ClientCapabilities.under(interestGroupClientCapabilities, 'articleSection'),
                    {
                        implementationParams: { interestGroupId: interestGroup.id },
                        authorizerData: articleSectionAuthorizerData(group),
                    },
                )}
            />
            <SocialIcons
                socialIcons={interestGroup.socialIcons}
                owner={interestGroup.name}
                capability={ClientCapabilities.bind(
                    ClientCapabilities.under(interestGroupClientCapabilities, 'updateSocialIcons'),
                    { implementationParams: { interestGroupId: interestGroup.id }, authorizerData: group },
                )}
                className={`
                    ${socialIconsOnPageClassName}
                    mt-2
                `}
            />
        </div>
    )
}
