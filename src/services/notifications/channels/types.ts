import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { NotificationChannel, Permission } from '@/prisma-generated-pn-types'

/** What tells one channel's kind, and it from the others of its kind. */
export type ChannelOfAccess = Pick<NotificationChannel, 'id' | 'purpose' | 'special' | 'eventKind'>

export type ChannelAccessArgs = {
    prisma: PrismaPossibleTransaction<false>,
    channel: ChannelOfAccess,
    defaultPermissions: Permission[],
}
