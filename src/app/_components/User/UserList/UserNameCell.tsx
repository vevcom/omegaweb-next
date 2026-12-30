import { classLabelOf } from './classLabelOf'
import UserDisplayName from '@/components/User/UserDisplayName'
import ProfilePicture from '@/components/User/ProfilePicture'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { UserPagingReturn } from '@/services/users/types'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    user: UserPagingReturn
    /**
     * Makes the name a link to this href. Clicks on it do not propagate, so a clickable
     * row around it does not navigate a second time.
     */
    href?: AppHref,
    /** Shown last on the phone's line under the name, where the list has a column of it. */
    relationshipStatus?: string,
}

export default function UserNameCell({ user, href, relationshipStatus }: PropTypes) {
    const displayName = <UserDisplayName width={16} user={user} />
    // A phone has no room for the other columns, so their values go on a line under the name.
    const details = [`@${user.username}`, classLabelOf(user), user.studyProgramme, relationshipStatus]
        .filter(Boolean).join(' · ')

    return (
        <div className="flex items-center gap-3">
            <ProfilePicture profileImage={user.image} width={36} className="size-9 shrink-0" />
            <div className="min-w-0">
                {
                    href ? (
                        <SiteLink
                            href={href}
                            prefetch={false}
                            className="
                                block text-inherit
                                hover:no-underline
                            "
                            onClick={event => event.stopPropagation()}
                        >
                            {displayName}
                        </SiteLink>
                    ) : displayName
                }
                <span className="
                    hidden
                    max-mobile:block
                    text-s text-base-content/80
                ">{details}</span>
            </div>
        </div>
    )
}
