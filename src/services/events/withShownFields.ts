import '@ow-server-only'
import { eventFieldsButLink, eventFieldsToExpose } from './constants'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { withLinkedImage } from '@/cms/images/withLinkedImage'
import { withLogo } from '@/services/careers/companies/withLogo'
import type { LinkedEvent } from './types'
import type { RowOf } from '@/prisma/types'

const { Company, Event, EventQuota, EventVariant } = prisma8Of(root).orm.public

/** The quotas as the lists and the event page show them, in fill order, with how many hold a place in each. */
export const withQuotaFields = EventQuota.fragment(quotas => quotas
    .select('id', 'name', 'order', 'places', 'visibilityId')
    .orderBy([({ order }) => order.asc(), ({ id }) => id.asc()])
    .include('registrations', registrations => registrations.count()))

/** The variants in order, with how many wait for a place in each. Their quotas are included apart. */
export const withVariantFields = EventVariant.fragment(variants => variants
    .select(
        'id',
        'name',
        'description',
        'order',
        'registrationType',
        'registrationStart',
        'registrationEnd',
        'takesPayment',
        'price',
        'paymentStart',
        'paymentEnd',
        'requeueUnpaidRegistrations',
    )
    .orderBy([({ order }) => order.asc(), ({ id }) => id.asc()])
    .include('waitingListRegistrations', registrations => registrations.count()))

/**
 * What an event shows of its company. The company's other fields take COMPANY_USE or membership of
 * it to read, while the event may be read by everyone.
 */
export const withCompanyFields = Company.fragment(companies => companies.with(withLogo).select('id', 'name'))

/** What the lists of events show: the exposed fields, the variants, the cover image, the company and the tags. */
export const withListFields = Event.fragment(events => events
    .select(...eventFieldsToExpose)
    .include('variants', variants => variants
        .with(withVariantFields)
        .include('quotas', quotas => quotas.with(withQuotaFields)))
    .include('coverImage', coverImage => coverImage.with(withLinkedImage))
    .include('company', company => company.with(withCompanyFields))
    .include('eventTagEvents', eventTagEvents => eventTagEvents.include('tag')))

/** The event's own fields as its read and its writes give them. */
export const withFieldsButLink = Event.fragment(events => events.select(...eventFieldsButLink))

/** What is shown of an event that another may be linked to. */
export const withLinkableFields = Event.fragment(events => events
    .select('id', 'name', 'eventStart', 'published')
    .include('company', company => company.select('name')))

/** What an event shows of the event linked to it, to those who may see that one. */
export const withLinkedFields = Event.fragment(events => events
    .select('id', 'kind', 'name', 'published')
    .include('variants', variants => variants
        .select('id')
        .include('quotas', quotas => quotas.select('places'))))

export function linkedEventOf({ variants, ...event }: RowOf<typeof withLinkedFields>): LinkedEvent {
    return { ...event, takesRegistration: variants.some(variant => variant.quotas.some(quota => quota.places > 0)) }
}
