import { registrantDotReasons, REGISTRATION_READER_TYPE } from './constants'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { dotDataFieldSchemas } from '@/services/dots/schemas'
import { eventDotRules } from '@/services/events/dotRules'
import { eventParamsFieldSchemas } from '@/services/events/schemas'
import { searchParamsFieldSchemas } from '@/services/search/schemas'
import { PaymentProvider } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const eventRegistrationDataFieldSchemas = z.object({
    userId: z.number({ required_error: 'Ingen bruker er valgt' }).min(0),
    variantId: z.number().min(0),
    note: z.string().max(200, 'Merknader kan ha maks 200 tegn'),
    quotaId: z.number().int(),
    slotId: z.number().int(),
    name: z.string().min(2),
    attended: z.boolean(),
    manuallyPaid: z.boolean(),
    finished: z.boolean(),
    toWaitingList: z.array(z.number().int()),
    placements: z.array(z.object({ registrationId: z.number().int(), slotId: z.number().int() })),
    /** The value of each dot given to those who did not show up, capped since they are given by the dozen. */
    value: dotDataFieldSchemas.shape.value.refine(
        value => value <= eventDotRules.mostAtOnce,
        `Kan gi høyst ${eventDotRules.mostAtOnce} prikker om gangen.`,
    ),
    reason: dotDataFieldSchemas.shape.reason,
    eventReason: z.enum(registrantDotReasons),
    userIds: z.number().array().refine(userIds => userIds.length > 0, 'Velg minst én bruker'),
    provider: z.nativeEnum(PaymentProvider).optional(),
    manualFees: z.number().nonnegative().default(0),
    description: z.string().optional(),
})

export const eventRegistrationParamsFieldSchemas = z.object({
    id: z.number(),
    eventId: z.number().min(0),
    userId: z.number().min(0),
    registrationId: z.number().min(0),
    variantId: z.number().min(0),
    quotaId: z.number().min(0),
    slotId: z.number().min(0),
    registeredById: z.number().min(0),
    type: z.nativeEnum(REGISTRATION_READER_TYPE),
    search: searchParamsFieldSchemas.shape.query,
    direction: z.enum(['UP', 'DOWN']),
    amountFromBalance: z.number().nonnegative().default(0),
    kinds: eventParamsFieldSchemas.shape.kinds,
    queuedAt: z.date(),
    variantOrder: z.number().int(),
    quotaOrder: z.number().int(),
    paidById: z.number().optional(),
    asAdmin: z.boolean(),
    // The one linked event a refusal for want of a seat may name, the one the registering user was found to see.
    seenLinkedEventId: z.number().nullable().default(null),
})

/**
 * A page of one segment of the registration queue of an event - the registrations that took the
 * places of the event, or the ones on the waiting list past them. The cursor is what the last one
 * shown was sorted by, see `eventRegistrationLib.pageCursor`.
 */
export const eventRegistrationPageParamsSchema = readPageInputSchemaObject(
    eventRegistrationParamsFieldSchemas.pick({
        variantOrder: true,
        quotaOrder: true,
        queuedAt: true,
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
