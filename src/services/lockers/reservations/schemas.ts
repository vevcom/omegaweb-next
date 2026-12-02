import { z } from 'zod'

export const lockerReservationDataFieldSchemas = z.object({
    groupId: z.number().int().nullable(),
    // A reservation with no end date lasts until it is changed.
    endDate: z.date().optional().transform(endDate => endDate ?? null),
    // The box the form hides the end date by; a reservation with it ticked has no end date.
    indefiniteDate: z.boolean().optional(),
})

export const lockerReservationParamsFieldSchemas = z.object({
    id: z.number(),
    lockerId: z.number(),
    userId: z.number(),
})

export const deactivateExpiredReservationsParams = lockerReservationParamsFieldSchemas.pick({ lockerId: true }).partial()
