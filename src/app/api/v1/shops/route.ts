import { apiHandler } from '@/api/apiHandler'
import { shopOperations } from '@/services/shop/shop/operations'

export const GET = apiHandler.apiKey({
    serviceOperation: shopOperations.readMany,
})
