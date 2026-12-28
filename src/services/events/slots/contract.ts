import { eventSlotDataFieldSchemas, eventSlotParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

export const eventSlotInternalContract = defineSubContract('eventSlotsInternal', {
    saveSchedule: {
        params: eventSlotParamsFieldSchemas.pick({ variantId: true }),
        data: eventSlotDataFieldSchemas.pick({ schedule: true }),
    },
})
