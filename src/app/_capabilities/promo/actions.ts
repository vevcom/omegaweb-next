'use server'
import { promoOperations } from '@/services/promo/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createPromoAction = makeAction(promoOperations.create)
export const updatePromoAction = makeAction(promoOperations.update)
export const updatePromoImageAction = makeAction(promoOperations.updateImage)
export const destroyPromoAction = makeAction(promoOperations.destroy)

export const readPageOfImagesInPromoImageCollectionAction =
    makeAction(promoOperations.imageCollection.readPageOfImagesInCollection)
