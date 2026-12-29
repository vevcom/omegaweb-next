import '@ow-server-only'
import { userBasicFields, userPrivateFields, userProfileFields } from './constants'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'

const { User } = prisma8Of(root).orm.public

const withFlairs = User.fragment(users => users.include('flairs', flairs => flairs
    .select('id', 'rank', 'colorR', 'colorG', 'colorB')
    .include('image', image => image.with(withProcessedFiles))))

/** Reads the fields of `userCardSelection`, for Prisma 8. */
export const withCard = User.fragment(users => users.with(withFlairs).select(...userBasicFields))

/** What a member may see of another member. */
export const withProfile = User.fragment(users => users.with(withFlairs).select(...userProfileFields))

/** Reads the fields of `userPrivateSelection`, for Prisma 8. Only for the user themselves and USERS_ADMIN. */
export const withPrivateFields = User.fragment(users => users.with(withFlairs).select(...userPrivateFields))
