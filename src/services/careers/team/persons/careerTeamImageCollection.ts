import '@ow-server-only'
import { careerTeamImageExtensions } from './constants'
import { careersTeamPersonContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'

export const careerTeamImageCollection = implementSpecialCollection(careersTeamPersonContract.imageCollection, {
    special: 'CAREERTEAMIMAGES',
    allowedExtensions: careerTeamImageExtensions,
    config: {
        name: 'Karriereteamet',
        description: 'Portretter av teamet på karrieresidene. Hvert bilde tilhører nøyaktig én person.',
    }
})
