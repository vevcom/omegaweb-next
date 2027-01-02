import { apiHandler } from '@/api/apiHandler'
import { purchaseOperations } from '@/services/shop/purchase/operations'

export const POST = apiHandler.apiKey({
    serviceOperation: purchaseOperations.createByStudentCard,
})
