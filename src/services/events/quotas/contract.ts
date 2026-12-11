import { eventQuotaDataFieldSchemas, eventQuotaInternalDataFieldSchemas, eventQuotaParamsFieldSchemas } from './schemas'
import { canSeeEvent } from '@/services/events/auth'
import { visibilityContract } from '@/services/visibility/contract'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const quotaId = eventQuotaParamsFieldSchemas.pick({ id: true })
const variantId = eventQuotaParamsFieldSchemas.pick({ variantId: true })
const quotaFields = eventQuotaDataFieldSchemas.pick({ name: true, places: true, visibilityRequirements: true })

export const eventQuotaContract = defineContract('eventQuotas', {
    visibility: visibilityContract.readMatrix.implement({
        implementationParams: quotaId,
        authorizer: canSeeEvent,
    }),
})

export const eventQuotaInternalContract = defineSubContract('eventQuotasInternal', {
    create: { params: variantId, data: quotaFields },
    update: { params: quotaId, data: quotaFields.partial() },
    destroy: { params: quotaId },
    reorder: { params: variantId, data: eventQuotaDataFieldSchemas.pick({ quotaIds: true }) },
    saveSetup: { params: variantId, data: eventQuotaInternalDataFieldSchemas.pick({ quotas: true }) },
})
