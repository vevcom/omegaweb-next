import type { NotificationMethodGeneral } from './types'

export const notificationMethodsDisplayMap = {
    email: 'E-post',
    emailWeekly: 'Ukentlig e-post',
    push: 'Push-varsel',
    feed: 'Feed',
} satisfies Record<keyof NotificationMethodGeneral, string>

export const allNotificationMethodsOn: NotificationMethodGeneral = {
    email: true,
    emailWeekly: true,
    push: true,
    feed: true,
}

export const allNotificationMethodsOff: NotificationMethodGeneral = {
    email: false,
    emailWeekly: false,
    push: false,
    feed: false,
}

export const notificationMethodTypes = ['availableMethods'] as const
export const notificationMethodsArray = [
    'email',
    'emailWeekly',
    'push',
    'feed',
] as const satisfies (keyof NotificationMethodGeneral)[]
