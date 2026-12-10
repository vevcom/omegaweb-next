import { maxDotsForNotShowingUp, REGISTRATION_READER_TYPE } from './constants'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { dotDataFieldSchemas } from '@/services/dots/schemas'
import { searchMaxLength } from '@/services/search/constants'
import { PaymentProvider, SpecialEventTags } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const eventRegistrationDataFieldSchemas = z.object({
    userId: z.number({ required_error: 'Ingen bruker er valgt' }).min(0),
    variantId: z.number().min(0),
    note: z.string().max(200, 'Merknader kan ha maks 200 tegn'),
    quotaId: z.number().int(),
    name: z.string().min(2),
    attended: z.boolean(),
    manuallyPaid: z.boolean(),
    /** The value of each dot given to those who did not show up, capped since they are given by the dozen. */
    value: dotDataFieldSchemas.shape.value.refine(
        value => value <= maxDotsForNotShowingUp,
        `Kan gi høyst ${maxDotsForNotShowingUp} prikker om gangen.`,
    ),
    reason: dotDataFieldSchemas.shape.reason,
    userIds: z.number().array().refine(userIds => userIds.length > 0, 'Velg minst én bruker'),
})

export const eventRegistrationParamsFieldSchemas = z.object({
    id: z.number(),
    eventId: z.number().min(0),
    userId: z.number().min(0),
    registrationId: z.number().min(0),
    variantId: z.number().min(0),
    quotaId: z.number().min(0),
    registeredById: z.number().min(0),
    type: z.nativeEnum(REGISTRATION_READER_TYPE),
    search: z.string().trim().max(searchMaxLength),
    direction: z.enum(['UP', 'DOWN']),
    provider: z.nativeEnum(PaymentProvider).optional(),
    amountFromBalance: z.coerce.number().nonnegative().default(0),
    manualFees: z.coerce.number().nonnegative().default(0),
    description: z.string().optional(),
    specialTag: z.nativeEnum(SpecialEventTags).optional(),
    paidById: z.number().optional(),
})

/**
 * A page of one segment of the registration queue of an event - the registrations that took the
 * places of the event, or the ones on the waiting list past them.
 */
export const eventRegistrationPageParamsSchema = readPageInputSchemaObject(
    eventRegistrationParamsFieldSchemas.pick({
        id: true,
    }),
    eventRegistrationParamsFieldSchemas.pick({
        eventId: true,
        type: true,
    }).extend({
        variantId: eventRegistrationParamsFieldSchemas.shape.variantId.optional(),
        search: eventRegistrationParamsFieldSchemas.shape.search.optional(),
    }),
)

// Left out, the variant is the event's only one, and the quota the first with a place.
const variantIdOptional = { variantId: eventRegistrationParamsFieldSchemas.shape.variantId.optional() }
const quotaIdNullish = { quotaId: eventRegistrationParamsFieldSchemas.shape.quotaId.nullish() }

const userAndEvent = eventRegistrationParamsFieldSchemas.pick({
    userId: true,
    eventId: true,
}).extend(variantIdOptional)

const eventId = eventRegistrationParamsFieldSchemas.pick({
    eventId: true,
})

const eventAndVariant = eventId.extend(variantIdOptional)

export const eventRegistrationSchemas = {
    params: {
        register: userAndEvent.extend(quotaIdNullish),
        unregister: eventRegistrationParamsFieldSchemas.pick({
            registrationId: true,
        }),
        resolveVariant: eventAndVariant,
        createPayment: eventRegistrationParamsFieldSchemas.pick({
            userId: true,
            paidById: true,
            eventId: true,
            provider: true,
            amountFromBalance: true,
            manualFees: true,
            description: true,
        }).extend(variantIdOptional),
    },
}
