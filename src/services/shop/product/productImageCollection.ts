import '@ow-server-only'
import { productContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'
import { allowedExtensions } from '@/services/images/subservice/constants'

export const productImageCollection = implementSpecialCollection(productContract.imageCollection, {
    special: 'PRODUCTIMAGES',
    allowedExtensions,
    config: {
        name: 'Produktbilder',
        description: 'Bildene av produktene i butikkene. De lastes opp fra produktet.',
    }
})
