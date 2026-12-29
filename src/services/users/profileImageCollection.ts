import '@ow-server-only'
import { profileImageExtensions } from './constants'
import { userContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'

export const profileImageCollection = implementSpecialCollection(userContract.imageCollection, {
    special: 'PROFILEIMAGES',
    allowedExtensions: profileImageExtensions,
    config: {
        name: 'Profilbilder',
        description: 'Bilder brukt som profilbilder. Hvert bilde i denne samlingen tilhører nøyaktig én bruker.',
    }
})
