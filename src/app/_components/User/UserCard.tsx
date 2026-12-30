import UserDisplayName from './UserDisplayName'
import ProfilePicture from './ProfilePicture'
import SiteLink from '@/components/SiteLink/SiteLink'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { relationshipStatusConfig } from '@/services/users/constants'
import type { CSSProperties } from 'react'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { RelationshipStatus } from '@/prisma-generated-pn-types'
import type { UserCard as UserCardData } from '@/services/users/types'

// TODO: Make nice and add picture
export default function UserCard({
    user,
    className,
    subText,
    relationshipStatus,
}: {
    user: UserCardData & {
        image: ExpandedImage
    },
    className?: string,
    subText?: string,
    /** Draws its ring around the picture. Given only where the reader may see it, see `relationshipStatusesFor`. */
    relationshipStatus?: RelationshipStatus,
}) {
    const [topFlair] = [...user.flairs].sort((flairA, flairB) => flairA.rank - flairB.rank)

    return <SiteLink
        className={`
            flex items-center gap-2 p-2 mx-2 mt-2 mb-0 box-border rounded-round no-underline text-base-content bg-base-200
            border-4 border-solid border-[var(--flairColor,var(--color-base-200))]
            [&>div>h6]:text-m
            [&>div>p]:text-s
            ${className ? className : ''}
        `}
        to={userRoutes.user(user)}
        style={topFlair ? {
            '--flairColor': `rgb(${topFlair.colorR}, ${topFlair.colorG}, ${topFlair.colorB})`,
        } as CSSProperties : undefined}
    >
        <ProfilePicture
            profileImage={user.image}
            width={60}
            ringColor={relationshipStatus && relationshipStatusConfig[relationshipStatus].ringColor}
        />
        <div>
            <h6>
                <UserDisplayName user={user} width={18} />
            </h6>
            {subText && <p>{subText}</p>}
        </div>
    </SiteLink>
}
