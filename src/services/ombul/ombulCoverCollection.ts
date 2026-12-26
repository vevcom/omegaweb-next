import '@ow-server-only'
import { ombulCoverExtensions } from './constants'
import { ombulContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'

export const ombulCoverCollection = implementSpecialCollection(ombulContract.imageCollection, {
    special: 'OMBULCOVERS',
    allowedExtensions: ombulCoverExtensions,
    config: {
        name: 'Ombulforsider',
        description: 'Bilder brukt som forsider for ombul. Hvert bilde i denne samlingen tilhører nøyaktig én ombul.',
    }
})
