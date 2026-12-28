import SocialIconsEditor from './SocialIconsEditor'
import SiteLink from '@/components/SiteLink/SiteLink'
import { externalHref } from '@/lib/sites/href'
import { socialPlatforms } from '@/services/socialIcons/constants'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { socialIconsContract } from '@/services/socialIcons/contract'
import type { SocialLinks } from '@/services/socialIcons/types'

type PropTypes = {
    links: SocialLinks,
    /** Who the links are to, as a screen reader says it: "Omega på Instagram". */
    owner: string,
    /** The owner's capability of the icons, which saves them and decides who may. */
    capability: ClientCapabilities.Of<typeof socialIconsContract.update>,
    className?: string,
}

/** An icon for each platform the owner has a link to. Who may edit them does so in edit mode, also where there are none. */
export default function SocialIcons({ links, owner, capability, className = '' }: PropTypes) {
    return (
        <div className={`
            relative w-fit
            has-[button]:min-w-[70px] has-[button]:min-h-[40px]
            ${className}
        `}>
            {Object.values(socialPlatforms).map(({ platform, name, icon }) => {
                const link = links[platform]
                return link && (
                    <SiteLink
                        key={platform}
                        href={externalHref(link)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${owner} på ${name}`}
                    >
                        <FontAwesomeIcon icon={icon} />
                    </SiteLink>
                )
            })}
            <SocialIconsEditor links={links} capability={capability} />
        </div>
    )
}
