import '@ow-server-only'
import { careersTeamPersonContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'
import { rasterExtensions } from '@/services/images/subservice/constants'

export const careerTeamImageCollection = implementSpecialCollection(careersTeamPersonContract.imageCollection, {
    special: 'CAREERTEAMIMAGES',
    allowedExtensions: rasterExtensions,
    config: {
        name: 'Karriereteamet',
        description: 'Portretter av teamet på karrieresidene. Hvert bilde tilhører nøyaktig én person.',
    }
})
