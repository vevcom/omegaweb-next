import {
    createPromoAction,
    destroyPromoAction,
    readPageOfImagesInPromoImageCollectionAction,
    updatePromoAction,
    updatePromoImageAction,
} from './actions'
import { promoContract } from '@/services/promo/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const promoCapabilities = defineCapabilities(promoContract, {
    create: createPromoAction,
    update: updatePromoAction,
    updateImage: updatePromoImageAction,
    destroy: destroyPromoAction,
    imageCollection: {
        readPageOfImagesInCollection: readPageOfImagesInPromoImageCollectionAction,
    },
})
