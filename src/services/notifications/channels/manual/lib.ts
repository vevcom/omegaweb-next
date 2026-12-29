import { notificationMethodsArray, notificationMethodsDisplayMap } from '@/services/notifications/constants'
import { listInWords } from '@/lib/listInWords'
import type { NotificationMethodGeneral, NotificationMethods } from '@/services/notifications/types'

export const manualNotificationChannelLib = {
    methodsOn,
    listMethods,
} as const

function methodsOn(methods: NotificationMethodGeneral) {
    return notificationMethodsArray.filter(method => methods[method])
}

function listMethods(methods: NotificationMethods[]) {
    return listInWords(methods.map(method => notificationMethodsDisplayMap[method].toLowerCase()))
}
