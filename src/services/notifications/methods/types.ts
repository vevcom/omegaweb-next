import type { pushRecipientIncluder } from './constants'
import type { Notification, Prisma } from '@/prisma-generated-pn-types'

/** A notification with the name of the channel it was sent on, which the mails name. */
export type NotificationWithChannel = Notification & { channel: { name: string } }

/** With the alias of its channel too, which its mails are from. */
export type NotificationToMail = Notification & { channel: { name: string, mailAlias: { address: string } } }

export type WeeklyDigestNotification = NotificationWithChannel

export type PushRecipient = Prisma.BrowserPushSubscriptionGetPayload<{ include: typeof pushRecipientIncluder }>

/**
 * How far a notification has come by mail, in ids of users. While the mail server has none of its mails, everyone is
 * asked for again, `askFirst` before the others. Once it has, or may have, some, only those left are, and `since` is
 * when it first had some.
 */
export type EmailProgress =
    | { state: 'NONE_OUT', askFirst: number[] }
    | { state: 'SOME_OUT', left: number[], since: number }

/** What a round came to. `givenUp` is how many mails the server never took and is not asked for again. */
export type EmailStep = EmailProgress | { state: 'OVER', givenUp: number }
