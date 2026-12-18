import { flairAuth } from '@/services/flairs/auth'
import { ombulCoversImagePanelAuth } from '@/services/ombul/auth'
import { committeeLogosImagePanelAuth } from '@/services/groups/committees/auth'
import { profileImagesImagePanelAuth } from '@/services/users/auth'
import { standardImageCollectionAuth } from '@/services/images/standard/auth'
import { promoAuth } from '@/services/promo/auth'
import { careersTeamPersonAuth } from '@/services/careers/team/persons/auth'
import { companyLogosImagePanelAuth } from '@/services/careers/companies/auth'
import type { SpecialCollection } from '@/prisma-generated-pn-types'

/**
 * The panel auth of each special collection, keyed by the collection: whether the session may see
 * its image panel, and administrates the collection when linking an image from it. That of an owner in
 * the contract form is the rule of its `readCollection`.
 */
export const specialImagePanelAuth = {
    FLAIRIMAGES: flairAuth.imageCollection.readCollection,
    OMBULCOVERS: ombulCoversImagePanelAuth,
    COMMITTEELOGOS: committeeLogosImagePanelAuth,
    PROFILEIMAGES: profileImagesImagePanelAuth,
    STANDARDIMAGES: standardImageCollectionAuth.imageCollection.readCollection,
    PROMOIMAGES: promoAuth.imageCollection.readCollection,
    CAREERTEAMIMAGES: careersTeamPersonAuth.imageCollection.readCollection,
    COMPANYLOGOS: companyLogosImagePanelAuth,
} as const satisfies Record<SpecialCollection, unknown>
