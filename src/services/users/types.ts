import type {
    userBasicSelection,
    userCardSelection,
    userProfileSelection,
    userPrivateSelection
} from './constants'
import type { userReadPageParamsSchema } from './schemas'
import type { InferPagingCursor, InferPagingDetails } from '@/lib/paging/schema'
import type { ClassLevel, OmegaMembershipLevel, RelationshipStatus } from '@/prisma-generated-pn-types'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { ExpandedImage } from '@/services/images/subservice/types'

/**
 * Who a read of users covers. See userPartitions.
 */
export type UserPartition = 'activeOmegaStudents' | 'unarchived' | 'archived'

export type UserBasic = Prisma.UserGetPayload<{ select: typeof userBasicSelection }>
export type UserCard = Prisma.UserGetPayload<{ select: typeof userCardSelection }>
export type UserProfile = Prisma.UserGetPayload<{ select: typeof userProfileSelection }>
export type UserFiltered = Prisma.UserGetPayload<{ select: typeof userPrivateSelection }>
export type UserBasicWithEmail = UserBasic & Pick<UserProfile, 'email'>

/** By the id of the user. */
export type RelationshipStatuses = Partial<Record<number, RelationshipStatus>>

export type StandardMembeships = {
    class?: ClassLevel
    studyProgramme?: string
    membershipType?: OmegaMembershipLevel
}

export type UserPagingReturn = UserCard & StandardMembeships & {
    image: ExpandedImage
    /** Only from a read whose readers all see it on the profile. */
    relationshipStatus?: RelationshipStatus
    selectedGroupInfo?: {
        title?: string
        admin?: boolean
    }
}

/**
 * Groups is an array of group ids and order. They will be ANDed together.
 * PartOfName is a string that is part of the name of the user.
 * selectedGroup will also filter on that group, but will also return extra
 * info about that membership.
 * relationshipStatus is refused by a read that does not show it.
 */
export type UserDetails = InferPagingDetails<typeof userReadPageParamsSchema>

export type RegisterNewEmailType = {
    verified: boolean,
    email: string,
}

export type UserCursor = InferPagingCursor<typeof userReadPageParamsSchema>
