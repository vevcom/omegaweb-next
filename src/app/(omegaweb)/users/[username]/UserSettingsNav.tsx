import { texts } from './texts'
import Button from '@/components/UI/Button'
import PickedText from '@/components/UI/PickedText'
import { userNavDef } from '@/app/(omegaweb)/users/[username]/userNavDef'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import SiteLink from '@/components/SiteLink/SiteLink'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronDown, faCog } from '@fortawesome/free-solid-svg-icons'
import type { UserNavSubject } from '@/app/(omegaweb)/users/[username]/userNavDef'

/**
 * The settings group of a user's pages, as one button for the profile to show under its log out
 * button, which unfolds into a button per page.
 */
export default async function UserSettingsNav({ username, userId }: UserNavSubject) {
    const session = await RenderCacheServerSession.fromNextAuth()
    const items = await userNavDef({ username, userId }).settings.visible(session)

    if (items.length === 0) return null

    return (
        <details className="group">
            <summary className="
                btn-neutral flex items-center gap-[0.5em] list-none
                [&::-webkit-details-marker]:hidden
            ">
                <FontAwesomeIcon icon={faCog} />
                <p className="w-[8em] flex items-center justify-center gap-[0.5em]">
                    <PickedText>{texts.settings}</PickedText>
                    <FontAwesomeIcon icon={faChevronDown} className="
                        transition-transform duration-300
                        group-open:rotate-180
                    " />
                </p>
            </summary>
            <div className="flex flex-col items-center gap-2">
                {items.map(item => (
                    <SiteLink key={item.key} href={item.href}>
                        <Button color="neutral" className="flex! items-center! gap-[0.5em]!">
                            <FontAwesomeIcon icon={item.icon} />
                            <p className="w-[8em]">{item.name}</p>
                        </Button>
                    </SiteLink>
                ))}
            </div>
        </details>
    )
}
