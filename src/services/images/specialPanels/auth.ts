import { flairAuth } from '@/services/flairs/auth'
import { ombulAuth } from '@/services/ombul/auth'
import { committeeAuth } from '@/services/groups/committees/auth'
import { userAuth } from '@/services/users/auth'
import { standardImageCollectionAuth } from '@/services/images/standard/auth'
import { promoAuth } from '@/services/promo/auth'
import { careersTeamPersonAuth } from '@/services/careers/team/persons/auth'
import { companyAuth } from '@/services/careers/companies/auth'
import { productAuth } from '@/services/shop/product/auth'
import type { SpecialCollection } from '@/prisma-generated-pn-types'

/**
 * The panel auth of each special collection, keyed by the collection: whether the session may see
 * its image panel, and administrates the collection when linking an image from it, which is the authorizer of
 * its owner's `readCollection`.
 */
export const specialImagePanelAuth = {
    FLAIRIMAGES: flairAuth.imageCollection.readCollection,
    OMBULCOVERS: ombulAuth.imageCollection.readCollection,
    COMMITTEELOGOS: committeeAuth.imageCollection.readCollection,
    PROFILEIMAGES: userAuth.imageCollection.readCollection,
    STANDARDIMAGES: standardImageCollectionAuth.imageCollection.readCollection,
    PROMOIMAGES: promoAuth.imageCollection.readCollection,
    CAREERTEAMIMAGES: careersTeamPersonAuth.imageCollection.readCollection,
    COMPANYLOGOS: companyAuth.imageCollection.readCollection,
    PRODUCTIMAGES: productAuth.imageCollection.readCollection,
} as const satisfies Record<SpecialCollection, unknown>
