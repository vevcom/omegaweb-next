import type { pushRecipientIncluder } from './constants'
import type { Notification, Prisma } from '@/prisma-generated-pn-types'

/** A notification with the name of the channel it was sent on, which the mails name. */
export type NotificationWithChannel = Notification & { channel: { name: string } }

/** With the alias of its channel too, which its mails are from. */
export type NotificationToMail = Notification & { channel: { name: string, mailAlias: { address: string } } }

export type WeeklyDigestNotification = NotificationWithChannel

export type PushRecipient = Prisma.BrowserPushSubscriptionGetPayload<{ include: typeof pushRecipientIncluder }>
