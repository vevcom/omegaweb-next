import { REGISTRATION_READER_TYPE } from './constants'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { Zpn } from '@/lib/fields/zpn'
import { searchMaxLength } from '@/services/search/constants'
import { PaymentProvider, SpecialEventTags } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const eventRegistrationDataFieldSchemas = z.object({
    note: z.string().max(200, 'Merknader kan ha maks 200 tegn'),
    quotaId: z.number().int(),
    name: z.string().min(2),
    attended: Zpn.checkboxOrBoolean({ label: 'Møtt' }),
    manuallyPaid: z.boolean(),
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
const quotaIdOptional = { quotaId: eventRegistrationParamsFieldSchemas.shape.quotaId.optional() }

const userAndEvent = eventRegistrationParamsFieldSchemas.pick({
    userId: true,
    eventId: true,
}).extend(variantIdOptional)

const registrationId = eventRegistrationParamsFieldSchemas.pick({
    registrationId: true,
})

const eventId = eventRegistrationParamsFieldSchemas.pick({
    eventId: true,
})

const eventAndVariant = eventId.extend(variantIdOptional)

export const eventRegistrationSchemas = {
    data: {
        createGuest: eventRegistrationDataFieldSchemas.pick({
            name: true,
            note: true,
        }),
        updateNotes: eventRegistrationDataFieldSchemas.pick({
            note: true,
        }),
        setAttendance: eventRegistrationDataFieldSchemas.pick({
            attended: true,
        }),
    },
    params: {
        create: userAndEvent,
        createAsAdmin: userAndEvent.extend(quotaIdOptional),
        createGuest: eventAndVariant.extend(quotaIdOptional),
        readOfUser: userAndEvent,
        updateNotes: registrationId,
        destroy: registrationId,
        registerAttendance: eventRegistrationParamsFieldSchemas.pick({
            userId: true,
            eventId: true,
            registeredById: true,
        }),
        setAttendance: eventRegistrationParamsFieldSchemas.pick({
            registrationId: true,
            registeredById: true,
        }),
        readAttendanceCounts: eventId,
        readNotAttended: eventId,
        createDot: eventId,
        createDotsForNonattendingUsers: eventId,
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
