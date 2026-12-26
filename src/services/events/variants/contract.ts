import { eventVariantInternalDataFieldSchemas, eventVariantParamsFieldSchemas, eventVariantFields } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const variantId = eventVariantParamsFieldSchemas.pick({ id: true })
const eventId = eventVariantParamsFieldSchemas.pick({ eventId: true })
const variant = eventVariantInternalDataFieldSchemas.pick(eventVariantFields)

export const eventVariantInternalContract = defineSubContract('eventVariantsInternal', {
    create: { params: eventId, data: variant },
    update: { params: variantId, data: variant.partial() },
    destroy: { params: variantId },
    reorder: { params: eventId, data: eventVariantInternalDataFieldSchemas.pick({ variantIds: true }) },
    saveSetup: { params: eventId, data: eventVariantInternalDataFieldSchemas.pick({ variants: true }) },
})
