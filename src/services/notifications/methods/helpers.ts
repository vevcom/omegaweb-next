import { pushDispatch } from './constants'
import {
    allNotificationMethodsOff,
    notificationMethodsArray,
} from '@/services/notifications/constants'
import { Site } from '@/lib/sites/site'
import { DomainContext } from '@/lib/sites/context'
import { isAppPath } from '@/lib/sites/href'
import type { NotificationMethodGeneral } from '@/services/notifications/types'
import type { UserBasic } from '@/services/users/types'

export function newAllMethodsOff() {
    return { ...allNotificationMethodsOff }
}

export function booleanOperationOnMethods(
    lhs: NotificationMethodGeneral,
    rhs: NotificationMethodGeneral,
    operation: 'AND' | 'OR' | 'XOR'
): NotificationMethodGeneral {
    const ret = Object.assign({}, lhs)

    for (const key of notificationMethodsArray) {
        switch (operation) {
            case 'AND':
                ret[key] &&= rhs[key]
                break
            case 'OR':
                ret[key] ||= rhs[key]
                break
            case 'XOR':
                ret[key] = ret[key] !== rhs[key]
                break
            default:
                throw new Error('The operation is not supported to do at NotificationMethods')
        }
    }

    return ret
}

export function truncate(text: string, maxLength: number) {
    return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text
}

/** A markdown link to the page a notification is about, for the mails. */
export function linkToNotificationPage(url: string | null) {
    if (!url || !isAppPath(url)) return null
    return `[Les mer på Omegaveven](<${DomainContext.publicUrl(Site.ofPath(url), url)}>)`
}

/** What a push shows the user of the notification, on a browser and on a phone alike, and the tag it is known by there. */
export function pushContent({ id, title, message }: { id: number, title: string, message: string }, user: UserBasic) {
    return {
        title: replaceSpecialSymbols(title, user),
        body: truncate(replaceSpecialSymbols(message, user), pushDispatch.maxBodyLength),
        tag: `notification-${id}`,
    }
}

export function replaceSpecialSymbols(text: string, user: UserBasic) {
    return text
        .replaceAll('%u', user.username)
        .replaceAll('%n', user.firstname)
        .replaceAll('%N', `${user.firstname} ${user.lastname}`)
}
