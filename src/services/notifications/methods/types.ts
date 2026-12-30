import type { pushRecipientIncluder } from './constants'
import type { UserBasicWithEmail } from '@/services/users/types'
import type { Notification, Prisma, WeeklyMailOutboxEntry } from '@/prisma-generated-pn-types'

export type NotificationWithChannel = Notification & { channel: { name: string } }

export type NotificationToMail = Notification & { channel: { name: string, mailAlias: { address: string } } }

export type WeeklyDigestNotification = NotificationWithChannel

export type PushRecipient = Prisma.BrowserPushSubscriptionGetPayload<{ include: typeof pushRecipientIncluder }>

type UserId = number

/** Whether the mail server has any of a notification's mails. `SOME_OUT` is also when it only may have. */
export type EmailProgress =
    | { state: 'NONE_OUT', askFirst: UserId[] }
    | { state: 'SOME_OUT', askOnly: UserId[], since: number }

export type EmailStep = EmailProgress | { state: 'OVER', givenUp: number }

export type WeeklyDigest = {
    user: UserBasicWithEmail,
    entries: (WeeklyMailOutboxEntry & { notification: WeeklyDigestNotification })[],
}

export type DigestFate = 'SENT' | 'SKIPPED' | 'GIVEN_UP' | 'KEPT'

export type DigestTry = { fate: Exclude<DigestFate, 'KEPT'> } | { fate: 'KEPT', reason: unknown }

export type DispatchOutcome = { state: EmailStep['state'], reached: number }
