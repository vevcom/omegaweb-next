import {
    readImagesPageInFlairImagesCollectionAction,
    readImagesPageInOmbulCoversCollectionAction,
    readImagesPageInCommitteeLogosCollectionAction,
    readImagesPageInProfileImagesCollectionAction,
    readImagesPageInStandardImagesCollectionAction,
    readImagesPageInPromoImagesCollectionAction,
    readImagesPageInCareerTeamImagesCollectionAction,
    readImagesPageInCompanyLogosCollectionAction,
} from '@/services/images/specialPanels/actions'
import type { ActionFromServiceOperation } from '@/services/actionTypes'
import type { SpecialCollectionImplementation } from '@/services/images/subservice/special/implement'
import type { SpecialCollection } from '@/prisma-generated-pn-types'

/**
 * What a frontend panel needs for a special collection, keyed by the `SpecialCollection` it shows:
 * the action paging through the images inside it.
 */
export const specialImagePanels = {
    FLAIRIMAGES: {
        readPageOfImagesInCollectionAction: readImagesPageInFlairImagesCollectionAction,
    },
    OMBULCOVERS: {
        readPageOfImagesInCollectionAction: readImagesPageInOmbulCoversCollectionAction,
    },
    COMMITTEELOGOS: {
        readPageOfImagesInCollectionAction: readImagesPageInCommitteeLogosCollectionAction,
    },
    PROFILEIMAGES: {
        readPageOfImagesInCollectionAction: readImagesPageInProfileImagesCollectionAction,
    },
    STANDARDIMAGES: {
        readPageOfImagesInCollectionAction: readImagesPageInStandardImagesCollectionAction,
    },
    PROMOIMAGES: {
        readPageOfImagesInCollectionAction: readImagesPageInPromoImagesCollectionAction,
    },
    CAREERTEAMIMAGES: {
        readPageOfImagesInCollectionAction: readImagesPageInCareerTeamImagesCollectionAction,
    },
    COMPANYLOGOS: {
        readPageOfImagesInCollectionAction: readImagesPageInCompanyLogosCollectionAction,
    },
} as const satisfies Record<SpecialCollection, {
    readPageOfImagesInCollectionAction:
        ActionFromServiceOperation<SpecialCollectionImplementation['readPageOfImagesInCollection']>,
}>
