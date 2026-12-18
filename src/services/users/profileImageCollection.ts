import '@ow-server-only'
import { userContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'
import { rasterExtensions } from '@/services/images/subservice/constants'

export const profileImageCollection = implementSpecialCollection(userContract.imageCollection, {
    special: 'PROFILEIMAGES',
    allowedExtensions: rasterExtensions,
    config: {
        name: 'Profilbilder',
        description: 'Bilder brukt som profilbilder. Hvert bilde i denne samlingen tilhører nøyaktig én bruker.',
    }
})
