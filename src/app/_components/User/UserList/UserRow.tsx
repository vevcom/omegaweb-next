import { usePickText } from '#pickText'
import UserDisplayName from '@/components/User/UserDisplayName'
import ProfilePicture from '@/components/User/ProfilePicture'
import { texts as wordTexts } from '@/components/UI/texts'
import { ClassLevelConfig } from '@/services/groups/constants'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { UserPagingReturn } from '@/services/users/types'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    user: UserPagingReturn
    groupSelected?: boolean,
    /**
     * Makes the name a link to this href. Clicks on it do not propagate, so a clickable
     * row around it does not navigate a second time.
     */
    href?: AppHref,
}

export default function UserRow({ user, groupSelected = false, href }: PropTypes) {
    const pickText = usePickText()
    const displayName = <UserDisplayName width={16} user={user} />
    const classLabel = user.class && (ClassLevelConfig[user.class].year ?? ClassLevelConfig[user.class].name)
    // A phone has no room for the other columns, so their values go on a line under the name.
    const details = [`@${user.username}`, classLabel, user.studyProgramme].filter(Boolean).join(' · ')

    return (
        <>
            <td>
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
            </td>
            <td className="max-mobile:hidden">{user.username}</td>
            <td className="max-mobile:hidden">{user.studyProgramme}</td>
            <td className="max-mobile:hidden">{classLabel}</td>
            {
                groupSelected && (<>
                    <td className="max-mobile:hidden">{user.selectedGroupInfo?.title}</td>
                    <td className="max-mobile:hidden">
                        {pickText(user.selectedGroupInfo?.admin ? wordTexts.yes : wordTexts.no)}
                    </td>
                </>)
            }
        </>
    )
}
