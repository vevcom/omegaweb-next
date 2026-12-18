import { eventQuotaSchemas } from './schemas'
import { canSeeEvent } from '@/services/events/auth'
import { visibilityContract } from '@/services/visibility/contract'
import { defineContract } from '@/services/serviceContract'

export const eventQuotaContract = defineContract('eventQuotas', {
    visibility: visibilityContract.readMatrix.implement({
        implementationParams: eventQuotaSchemas.params.visibility,
        authorizer: canSeeEvent,
    }),
})
