import { eventVariantSetupFormSchema } from './variants/schemas'
import { texts } from './texts'
import { texts as quotaTexts } from './quotas/texts'
import { texts as variantTexts } from './variants/texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { locationMapSchema } from '@/lib/maps/locationMap'
import { convertAmount } from '@/lib/currency/convert'
import { Zpn } from '@/lib/fields/zpn'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { searchMaxLength } from '@/services/search/constants'
import { EventCanView, EventKind } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const eventDataFieldSchemas = z.object({
    kind: z.nativeEnum(EventKind),
    name: z.string().min(5, 'Navnet må være minst 5 tegn').max(70, 'Navnet må være maks 70 tegn'),
    location: z.string().min(2, 'Stedet må være minst 2 tegn').max(100, 'Stedet må være maks 100 tegn')
        .or(z.literal('').transform(() => null)),
    locationMap: locationMapSchema.nullable().optional(),
    eventStart: Zpn.date({ label: 'Starttid' }),
    eventEnd: Zpn.date({ label: 'Sluttid' }),
    canBeViewedBy: z.nativeEnum(EventCanView),
    // The committee hosting the event, shown on its page.
    hostedByCommitteeId: z.number().int().nullable().optional(),
    companyId: z.number().int().nullable().optional(),
    // The event this one is linked to. See `linksTo` in kinds.ts.
    linkedEventId: z.number().int().nullable().optional(),
    requiresLinkedEventSeat: z.boolean(),
    // The account a paid event is paid into. Linked apart from the rest of the event (see
    // connectToLedgerAccount), since linking an account takes access to that account.
    ledgerAccountId: z.number().int(),

    // The first variant and quota of a new event, when it takes registration. Later ones, and
    // changes to these, go through the variant and quota services.
    takesRegistration: z.boolean(),
    // Left out, a slotted variant has as many as it has slots, and a list none.
    places: z.number({ invalid_type_error: issueMessage(quotaTexts.placesNotNumber) })
        .int(issueMessage(quotaTexts.placesNotWhole))
        .min(0, issueMessage(quotaTexts.placesNegative))
        .optional(),
    registrationStart: Zpn.date({ label: 'Påmeldingsstart' }).optional(),
    registrationEnd: Zpn.date({ label: 'Påmeldingsslutt' }).optional(),
    takesPayment: z.boolean().default(false),
    // In kroner, stored in øre.
    price: z.number({ invalid_type_error: issueMessage(variantTexts.priceNotNumber) })
        .min(0, issueMessage(variantTexts.priceNegative))
        .transform(val => convertAmount(val))
        .optional(),
    paymentStart: Zpn.date({ label: 'Betalingsstart' }).optional(),
    paymentEnd: Zpn.date({ label: 'Betalingsslutt' }).optional(),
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
    visibilityAdminRequirements: visibilityRequirementsSchema.min(1, issueMessage(texts.chooseAdministrators)),

    // What the form on the event's page holds besides the event's own fields. See saveSetup.
    variants: eventVariantSetupFormSchema,
    adminRequirements: visibilityRequirementsSchema.min(1, issueMessage(texts.chooseAdministrators)),
    // None while no account is picked, which leaves the link as it is.
    ledgerAccountSelection: z.number().int().nullable().transform(id => id ?? undefined),
    // The `updatedAt` of the event as the form was filled in from it. A save based on an event that
    // has since been saved by someone else is refused, so that it cannot undo what they saved.
    basedOnUpdatedAt: Zpn.date({ label: 'Sist lagret' }),
})

/**
 * The fields as an authorized operation has parsed them. An internal operation parses what it is
 * given once more, so it takes these: parsing them again changes nothing.
 */
export const eventInternalDataFieldSchemas = eventDataFieldSchemas.extend({
    location: z.string().nullable(),
})

export const eventParamsFieldSchemas = z.object({
    id: z.number(),
    eventId: z.number(),
    name: z.string().trim().max(searchMaxLength, `Maks lengde er ${searchMaxLength} tegn`).optional(),
    tags: z.array(z.string()).nullable(),
    // The user creating the event, who administrates a draft with no host.
    createdById: z.number().int().optional(),
    kinds: z.array(z.nativeEnum(EventKind)),
    companyId: z.number().int().optional(),
})

export const waitingListRefiner = (data: {
    waitingList?: boolean,
    takesRegistration?: boolean
}) => (data.takesRegistration || !data.waitingList)

export const waitingListMessage = issueMessage(texts.waitingListWithoutRegistration)

// Judges only a binding that is given. Left out, the kind decides, also for an event that takes no registration yet.
export const bindingRegistrationRefiner = (data: {
    bindingRegistration?: boolean,
    takesRegistration?: boolean
}) => (data.takesRegistration || !data.bindingRegistration)

export const bindingRegistrationMessage = issueMessage(texts.bindingWithoutRegistration)

export const eventFields = {
    name: true,
    location: true,
    locationMap: true,
    eventStart: true,
    eventEnd: true,
    canBeViewedBy: true,
    hostedByCommitteeId: true,
    companyId: true,
    tagIds: true,
    waitingList: true,
    bindingRegistration: true,
    allowRegistrationInMultipleVariants: true,
} as const

export const eventSetupFields = {
    ...eventFields,
    linkedEventId: true,
    requiresLinkedEventSeat: true,
    notifyAboutChange: true,
    variants: true,
    adminRequirements: true,
    ledgerAccountSelection: true,
    basedOnUpdatedAt: true,
} as const

export const eventCreateFields = {
    ...eventFields,
    kind: true,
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
