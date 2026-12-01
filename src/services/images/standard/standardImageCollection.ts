import '@ow-server-only'
import { standardImageCollectionContract } from './contract'
import { implementSpecialCollection } from '@/services/images/subservice/special/implement'
import { allowedExtensions } from '@/services/images/subservice/constants'

export const standardImageCollection = implementSpecialCollection(standardImageCollectionContract.imageCollection, {
    special: 'STANDARDIMAGES',
    allowedExtensions,
    config: {
        name: 'Standardbilder',
        description: `
            Bilder som er nødvendige for nettsiden.
            Denne samlingen er helt statisk og kan ikke endres.
            Mangler et standardbilde (et bilde i denne samlingen), genereres det på nytt
            fra den faste konfigurasjonen.
        `,
    }
})
