import '@ow-server-only'
import { companyContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'
import { allowedExtensions } from '@/services/images/subservice/constants'

export const companyLogoCollection = implementSpecialCollection(companyContract.imageCollection, {
    special: 'COMPANYLOGOS',
    // A logo comes as a vector as often as a raster image.
    allowedExtensions,
    config: {
        name: 'Bedriftslogoer',
        description: 'Logoene til bedriftene på karrieresidene. Hvert bilde tilhører nøyaktig én bedrift.',
    }
})
