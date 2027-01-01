import { apiHandler } from '@/api/apiHandler'
import { idFromText } from '@/lib/fields/id'
import { ServiceError } from '@/services/error'
import { productOperations } from '@/services/shop/product/operations'

export const GET = apiHandler({
    serviceOperation: productOperations.readByBarCode,
    query: searchParams => {
        const shopIdText = searchParams.get('shopId')
        const barcode = searchParams.get('barcode')
        if (!shopIdText?.trim() || !barcode?.trim()) {
            throw new ServiceError('BAD PARAMETERS', 'shopId and barcode are required.')
        }

        const shopId = idFromText(shopIdText)
        if (shopId === null) {
            throw new ServiceError('BAD PARAMETERS', [{ path: ['shopId'], message: 'shopId is not an id.' }])
        }

        return { barcode, shopId }
    },
})
