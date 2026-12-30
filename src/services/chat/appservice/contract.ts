import { chatAppserviceDataFieldSchemas, chatAppserviceParamsFieldSchemas } from './schemas'
import { requireSecret } from '@/auth/authorizer/RequireSecret'
import { defineContract } from '@/services/serviceContract'

export const chatAppserviceContract = defineContract('chatAppservice', {
    receiveTransaction: {
        params: chatAppserviceParamsFieldSchemas.pick({ homeserverToken: true }),
        data: chatAppserviceDataFieldSchemas.pick({ events: true }),
        authorizer: requireSecret({ errorMessage: 'Bare chattens homeserver sender hit' }),
    },
})
