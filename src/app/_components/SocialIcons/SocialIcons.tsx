import SocialIconsEditor from './SocialIconsEditor'
import SiteLink from '@/components/SiteLink/SiteLink'
import { externalHref } from '@/lib/sites/href'
import { socialPlatforms } from '@/services/socialIcons/constants'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { socialIconsContract } from '@/services/socialIcons/contract'
import type { OwnedSocialIcons } from '@/services/socialIcons/types'

type PropTypes = {
    socialIcons: OwnedSocialIcons,
    /** Who the links are to, as a screen reader says it: "Omega på Instagram". */
    owner: string,
    /** The owner's capability of the icons, which saves them and decides who may. */
    capability: ClientCapabilities.Of<typeof socialIconsContract.update>,
    className?: string,
}

/** The look of the icons of whoever a page is about, beside its text. */
export const socialIconsOnPageClassName = `
    flex flex-wrap
    empty:hidden
    [&>a]:p-2 [&>a]:text-base-content [&>a]:transition-colors
    [&>a:hover]:text-primary
    [&>a>svg]:size-6!
`

/** An icon for each platform the owner has a link to. Who may edit them does so in edit mode, also where there are none. */
export default function SocialIcons({ socialIcons, owner, capability, className = '' }: PropTypes) {
    return (
        <div className={`
            relative w-fit
            has-[button]:min-w-[70px] has-[button]:min-h-[40px]
            ${className}
        `}>
            {socialIcons.links.map(({ platform, name, link }) => (
                <SiteLink
                    key={platform}
                    href={externalHref(link)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${owner} på ${name}`}
                >
                    <FontAwesomeIcon icon={socialPlatforms[platform].icon} />
                </SiteLink>
            ))}
            <SocialIconsEditor inputs={socialIcons.inputs} capability={capability} />
        </div>
    )
}
