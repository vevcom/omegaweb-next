import '@ow-server-only'
import { committeeLogoExtensions } from './constants'
import { committeeContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'

export const committeeLogoCollection = implementSpecialCollection(committeeContract.imageCollection, {
    special: 'COMMITTEELOGOS',
    allowedExtensions: committeeLogoExtensions,
    config: {
        name: 'Komitélogoer',
        description: 'Bilder brukt som komitélogoer. Hvert bilde i denne samlingen tilhører nøyaktig én komité.',
    }
})
