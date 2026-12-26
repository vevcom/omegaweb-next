import '@ow-server-only'
import { committeeContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'
import { svgExtensions } from '@/services/images/subservice/constants'

export const committeeLogoCollection = implementSpecialCollection(committeeContract.imageCollection, {
    special: 'COMMITTEELOGOS',
    allowedExtensions: svgExtensions,
    config: {
        name: 'Komitélogoer',
        description: 'Bilder brukt som komitélogoer. Hvert bilde i denne samlingen tilhører nøyaktig én komité.',
    }
})
