import { createSelection } from '@/services/createSelection'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { EventCanView } from '@/prisma-generated-pn-types'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { Event, Prisma } from '@/prisma-generated-pn-types'

export const eventNameMaxLength = 70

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
    'requiresPhoneNumber',
    'allowRegistrationInMultipleVariants',
    'canBeViewedBy',
    'createdById',
] as const satisfies (keyof Event)[]

/** A quota as the lists and the event page show it, with how many hold one of its places. */
export const eventQuotaSummarySelection = {
    id: true,
    name: true,
    order: true,
    places: true,
    visibilityId: true,
    _count: {
        select: {
            registrations: true,
        },
    },
} as const satisfies Prisma.EventQuotaSelect

export const eventQuotaOrder = [
    { order: 'asc' },
    { id: 'asc' },
] satisfies Prisma.EventQuotaOrderByWithRelationInput[]

/** A variant with its quotas in fill order and how many wait for a place in it. */
export const eventVariantSummarySelection = {
    id: true,
    name: true,
    description: true,
    order: true,
    registrationType: true,
    registrationStart: true,
    registrationEnd: true,
    takesPayment: true,
    price: true,
    paymentStart: true,
    paymentEnd: true,
    requeueUnpaidRegistrations: true,
    quotas: {
        select: eventQuotaSummarySelection,
        orderBy: eventQuotaOrder,
    },
    _count: {
        select: {
            waitingListRegistrations: true,
        },
    },
} as const satisfies Prisma.EventVariantSelect

export const eventVariantOrder = [
    { order: 'asc' },
    { id: 'asc' },
] satisfies Prisma.EventVariantOrderByWithRelationInput[]

export const eventFilterSelection = {
    ...createSelection(eventFieldsToExpose),
    variants: {
        select: eventVariantSummarySelection,
        orderBy: eventVariantOrder,
    },
} as const satisfies Prisma.EventSelect

/**
 * What an event shows of its company. The company's other fields take COMPANY_USE or membership of
 * it to read, while the event may be read by everyone.
 */
export const eventCompanySelection = {
    select: {
        id: true,
        name: true,
        logoImage: { include: expandedImageIncluder },
    },
} as const satisfies Prisma.CompanyDefaultArgs

/** What the lists of events select: the exposed fields, the variants, the cover image, the company and the tags. */
export const eventListSelection = {
    ...eventFilterSelection,
    coverImage: {
        include: {
            image: { include: expandedImageIncluder }
        }
    },
    company: eventCompanySelection,
    eventTagEvents: {
        include: {
            tag: true
        }
    },
} as const satisfies Prisma.EventSelect

export const eventArchivePageOrder: SortKeys<
    Pick<Event, 'eventStart' | 'id'>,
    Prisma.EventWhereInput,
    Prisma.EventOrderByWithRelationInput
> = [
    { cursor: 'eventStart', direction: 'desc', column: <At>(eventStart: At) => ({ eventStart }) },
    { cursor: 'id', direction: 'desc', column: <At>(id: At) => ({ id }) },
]

/**
 * Left out of what the read and the writes of an event give, to those who may not see the
 * linked event. `readLinked` gives it to those who may.
 */
export const eventLinkOmitted = {
    linkedEventId: true,
    requiresLinkedEventSeat: true,
} as const satisfies Prisma.EventOmit

/** What an event shows of the event linked to it, to those who may see that one. */
export const linkedEventSelection = {
    id: true,
    kind: true,
    name: true,
    published: true,
    variants: { select: { quotas: { select: { places: true } } } },
} as const satisfies Prisma.EventSelect

/** An event as it is offered to link another to. */
export const linkableEventSelection = {
    id: true,
    name: true,
    eventStart: true,
    published: true,
    company: { select: { name: true } },
} as const satisfies Prisma.EventSelect
