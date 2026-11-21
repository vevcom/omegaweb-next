import { eventSlotDataFieldSchemas, eventSlotParamsFieldSchemas } from './schemas'
import { canSeeEvent } from '@/services/events/auth'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const variantId = eventSlotParamsFieldSchemas.pick({ variantId: true })

export const eventSlotContract = defineContract('eventSlots', {
    // Whether a slot is free tells no one who holds it.
    readOfVariant: {
        params: variantId,
        authorizer: canSeeEvent,
    },
})

export const eventSlotInternalContract = defineSubContract('eventSlotsInternal', {
    saveSchedule: {
        params: variantId,
        data: eventSlotDataFieldSchemas.pick({ schedule: true }),
    },
})
