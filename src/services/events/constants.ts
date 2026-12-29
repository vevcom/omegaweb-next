import { EventCanView } from '@/prisma-generated-pn-types'
import type { Event, Prisma } from '@/prisma-generated-pn-types'

export const eventCanBeViewedBy = {
    ALL: { label: 'Alle' },
    CAN_REGISTER: { label: 'Alle som kan melde seg på' }
} satisfies Record<EventCanView, { label: string }>

export const eventCanBeViewedByOptions = Object.values(EventCanView).map(opt => ({
    value: opt,
    label: eventCanBeViewedBy[opt].label
}))

export const eventFieldsToExpose = [
    'id',
    'kind',
    'name',
    'published',
    'location',
    'eventStart',
    'eventEnd',
    'waitingList',
    'bindingRegistration',
    'allowRegistrationInMultipleVariants',
    'canBeViewedBy',
    'createdById',
] as const satisfies (keyof Event)[]

/**
 * What the read and the writes of an event give of its own fields: all but the link. That is left out
 * since the linked event is told only to those who may see it, whom `readLinked` gives it to.
 */
export const eventFieldsButLink = [
    ...eventFieldsToExpose,
    'cmsParagraphId',
    'coverImageId',
    'hostedByCommitteeId',
    'companyId',
    'ledgerAccountId',
    'createdAt',
    'updatedAt',
    'visibilityAdminId',
    'notificationChannelId',
    'infoNotificationChannelId',
    'generalNotificationChannelId',
    'lead',
    'extraFields',
] as const satisfies Exclude<keyof Event, 'linkedEventId' | 'requiresLinkedEventSeat'>[]

/** Left out of what the writes of an event give, as of `eventFieldsButLink`. */
export const eventLinkOmitted = {
    linkedEventId: true,
    requiresLinkedEventSeat: true,
} as const satisfies Prisma.EventOmit

export const eventQuotaOrder = [
    { order: 'asc' },
    { id: 'asc' },
] satisfies Prisma.EventQuotaOrderByWithRelationInput[]

export const eventVariantOrder = [
    { order: 'asc' },
    { id: 'asc' },
] satisfies Prisma.EventVariantOrderByWithRelationInput[]
