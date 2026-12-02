import '@ow-server-only'
import { ombulContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'
import { rasterExtensions } from '@/services/images/subservice/constants'

export const ombulCoverCollection = implementSpecialCollection(ombulContract.imageCollection, {
    special: 'OMBULCOVERS',
    allowedExtensions: rasterExtensions,
    config: {
        name: 'Ombulforsider',
        description: 'Bilder brukt som forsider for ombul. Hvert bilde i denne samlingen tilhører nøyaktig én ombul.',
    }
})
