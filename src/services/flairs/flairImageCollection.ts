import '@ow-server-only'
import { flairContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'
import { allowedExtensions } from '@/services/images/subservice/constants'

export const flairImageCollection = implementSpecialCollection(flairContract.imageCollection, {
    special: 'FLAIRIMAGES',
    allowedExtensions,
    config: {
        name: 'Flairbilder',
        description: 'Bilder brukt av flairs. Hvert bilde i denne samlingen tilhører nøyaktig én flair.',
    }
})
