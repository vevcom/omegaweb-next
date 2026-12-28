import type { SpecialChannelAccess } from './specialAccess'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'
import type { VisibilityMatrix } from '@/services/visibility/types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { NotificationChannel, Permission } from '@/prisma-generated-pn-types'

/** What tells one channel's kind, and it from the others of its kind. */
export type ChannelOfAccess = Pick<NotificationChannel, 'id' | 'purpose' | 'special' | 'eventKind' | 'visibilityId'>

export type ChannelAccessArgs = {
    prisma: PrismaPossibleTransaction<false>,
    channel: ChannelOfAccess,
    defaultPermissions: Permission[],
}

/** Who has access to a special channel, as its owner says it, or to a manual one, by its visibility. */
export type StatedChannelAccess = SpecialChannelAccess | { visibility: VisibilityMatrix }

export type ChannelWithAccess = ExpandedNotificationChannel & { access: StatedChannelAccess }
