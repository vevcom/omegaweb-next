import { eventVariantSetupFormSchema } from './variants/schemas'
import { locationMapSchema } from '@/lib/maps/locationMap'
import { convertAmount } from '@/lib/currency/convert'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { searchMaxLength } from '@/services/search/constants'
import { EventCanView } from '@/prisma-generated-pn-types'
import { z } from 'zod'

// Missing, not a date and a date that is no instant, which an emptied required date field writes, are told alike.
const setupDate = (label: string) => z.date({ errorMap: () => ({ message: `${label} er ugyldig` }) })

export const eventDataFieldSchemas = z.object({
    name: z.string().min(5, 'Navnet må være minst 5 tegn').max(70, 'Navnet må være maks 70 tegn'),
    location: z.string().min(2, 'Stedet må være minst 2 tegn').max(100, 'Stedet må være maks 100 tegn')
        .or(z.literal('').transform(() => null)),
    locationMap: locationMapSchema.nullable().optional(),
    eventStart: setupDate('Starttid'),
    eventEnd: setupDate('Sluttid'),
    canBeViewedBy: z.nativeEnum(EventCanView),
    // The committee hosting the event, shown on its page.
    hostedByCommitteeId: z.number().int().nullable().optional(),
    // The account a paid event is paid into. Linked apart from the rest of the event (see
    // connectToLedgerAccount), since linking an account takes access to that account.
    ledgerAccountId: z.coerce.number().int(),

    // The first variant and quota of a new event, when it takes registration. Later ones, and
    // changes to these, go through the variant and quota services.
    takesRegistration: z.boolean(),
    places: z.number({ invalid_type_error: 'Antall plasser må være et tall' })
        .int('Antall plasser må være et helt tall')
        .min(0, 'Antall plasser kan ikke være negativt')
        .optional(),
    registrationStart: setupDate('Påmeldingsstart').optional(),
    registrationEnd: setupDate('Påmeldingsslutt').optional(),
    takesPayment: z.boolean().default(false),
    // In kroner, stored in øre.
    price: z.number({ invalid_type_error: 'Prisen må være et tall' })
        .min(0, 'Prisen kan ikke være negativ')
        .transform(val => convertAmount(val))
        .optional(),
    paymentStart: setupDate('Betalingsstart').optional(),
    paymentEnd: setupDate('Betalingsslutt').optional(),
    requeueUnpaidRegistrations: z.boolean().default(false),
    quotaVisibilityRequirements: visibilityRequirementsSchema.default([]),

    waitingList: z.boolean(),
    bindingRegistration: z.boolean().default(false),
    allowRegistrationInMultipleVariants: z.boolean().default(false),

    tagIds: z.array(z.number().int()),

    published: z.boolean(),
    notifyAboutChange: z.boolean().default(false),

    // Created with an empty admin visibility the event would be administrable by anyone until
    // someone narrowed it. A requirement with no conditions can never be satisfied, and so means
    // no one but those bypassing with EVENT_ADMIN.
    visibilityAdminRequirements: visibilityRequirementsSchema.min(1, 'Du må velge hvem som kan administrere arrangementet'),

    // What the form on the event's page holds besides the event's own fields. See saveSetup.
    variants: eventVariantSetupFormSchema,
    adminRequirements: visibilityRequirementsSchema.min(1, 'Du må velge hvem som kan administrere arrangementet'),
    // None while no account is picked, which leaves the link as it is.
    ledgerAccountSelection: z.number().int().nullable().transform(id => id ?? undefined),
    // The `updatedAt` of the event as the form was filled in from it. A save based on an event that
    // has since been saved by someone else is refused, so that it cannot undo what they saved.
    basedOnUpdatedAt: setupDate('Sist lagret'),
})

/**
 * The fields as an authorized operation has parsed them. An internal operation parses what it is
 * given once more, so it takes these: parsing them again changes nothing.
 */
const parsedFieldSchemas = eventDataFieldSchemas.extend({
    location: z.string().nullable(),
})

export const eventParamsFieldSchemas = z.object({
    id: z.number(),
    eventId: z.number(),
    name: z.string().trim().max(searchMaxLength).optional(),
    tags: z.array(z.string()).nullable(),
    // The user creating the event, who administrates a draft with no host.
    createdById: z.number().int().optional(),
})

export const waitingListRefiner = (data: {
    waitingList?: boolean,
    takesRegistration?: boolean
}) => (data.takesRegistration || !data.waitingList)

export const waitingListMessage = 'Kan ikke ha venteliste uten påmelding'

export const bindingRegistrationRefiner = (data: {
    bindingRegistration?: boolean,
    takesRegistration?: boolean
}) => (data.takesRegistration || !data.bindingRegistration)

export const bindingRegistrationMessage = 'Kan ikke ha bindende påmelding uten påmelding'

const eventFields = {
    name: true,
    location: true,
    locationMap: true,
    eventStart: true,
    eventEnd: true,
    canBeViewedBy: true,
    hostedByCommitteeId: true,
    tagIds: true,
    waitingList: true,
    bindingRegistration: true,
    allowRegistrationInMultipleVariants: true,
} as const

export const eventSetupFields = {
    ...eventFields,
    notifyAboutChange: true,
    variants: true,
    adminRequirements: true,
    ledgerAccountSelection: true,
    basedOnUpdatedAt: true,
} as const

const eventId = eventParamsFieldSchemas.pick({
    id: true,
})

export const eventCreateFields = {
    ...eventFields,
    takesRegistration: true,
    places: true,
    registrationStart: true,
    registrationEnd: true,
    takesPayment: true,
    price: true,
    paymentStart: true,
    paymentEnd: true,
    requeueUnpaidRegistrations: true,
    quotaVisibilityRequirements: true,
    visibilityAdminRequirements: true,
} as const

/**
 * The schemas of the internal `updateFields`, and of `connectToLedgerAccount`, which stays in this
 * form until the ledger is moved.
 */
export const eventSchemas = {
    data: {
        updateFields: parsedFieldSchemas.pick({
            ...eventFields,
            notifyAboutChange: true,
        }).partial(),
        connectToLedgerAccount: eventDataFieldSchemas.pick({
            ledgerAccountId: true,
        }),
    },
    params: {
        updateFields: eventId,
        connectToLedgerAccount: eventId,
    },
}
