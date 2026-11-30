import '@ow-server-only'
import { promoContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'
import { allowedExtensions } from '@/services/images/subservice/constants'

export const promoImageCollection = implementSpecialCollection(promoContract.imageCollection, {
    special: 'PROMOIMAGES',
    allowedExtensions,
    config: {
        name: 'Promobilder',
        description: 'Bakgrunnsbilder til promoene på forsiden. Hvert bilde tilhører nøyaktig én promo.',
    }
})
