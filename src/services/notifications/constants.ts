import type { NotificationMethodGeneral, NotificationMethods } from './types'

/**
 * The ways a notification reaches a user. `onForNewUser` is what a new user has on for ROOT, and so for every
 * channel until they choose for themselves.
 */
export const notificationMethods = {
    email: { label: 'E-post', onForNewUser: false },
    emailWeekly: { label: 'Ukentlig e-post', onForNewUser: false },
    push: { label: 'Push-varsel', onForNewUser: false },
    feed: { label: 'Feed', onForNewUser: true },
} as const satisfies Record<keyof NotificationMethodGeneral, { label: string, onForNewUser: boolean }>

export const notificationMethodsArray = Object.keys(notificationMethods).filter(isNotificationMethod)

export const notificationMethodsDisplayMap = ofEachMethod(method => notificationMethods[method].label)
export const notificationMethodsOfNewUser = ofEachMethod(method => notificationMethods[method].onForNewUser)
export const allNotificationMethodsOn = ofEachMethod(() => true)
export const allNotificationMethodsOff = ofEachMethod(() => false)

export const notificationMethodTypes = ['availableMethods'] as const

function ofEachMethod<Value>(valueOf: (method: NotificationMethods) => Value): Record<NotificationMethods, Value> {
    return {
        email: valueOf('email'),
        emailWeekly: valueOf('emailWeekly'),
        push: valueOf('push'),
        feed: valueOf('feed'),
    }
}

function isNotificationMethod(key: string): key is NotificationMethods {
    return Object.hasOwn(notificationMethods, key)
}
