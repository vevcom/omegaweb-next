import '@ow-server-only'
import { flairServerCapabilities } from '@/capabilities/flairs/serverCapabilities'
import { ombulServerCapabilities } from '@/capabilities/ombul/serverCapabilities'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { standardImageCollectionServerCapabilities } from '@/capabilities/images/standard/serverCapabilities'
import { promoServerCapabilities } from '@/capabilities/promo/serverCapabilities'
import { careersTeamPersonServerCapabilities } from '@/capabilities/careers/team/persons/serverCapabilities'
import { companyServerCapabilities } from '@/capabilities/careers/companies/serverCapabilities'
import { productServerCapabilities } from '@/capabilities/shop/product/serverCapabilities'
import type { SpecialCollection } from '@/prisma-generated-pn-types'

/** The image panels of the special collections assembled, each its owner's, for what shows all of them. */
export const specialImagePanelServerCapabilities = {
    FLAIRIMAGES: flairServerCapabilities.imageCollection,
    OMBULCOVERS: ombulServerCapabilities.imageCollection,
    COMMITTEELOGOS: committeeServerCapabilities.imageCollection,
    PROFILEIMAGES: userServerCapabilities.imageCollection,
    STANDARDIMAGES: standardImageCollectionServerCapabilities.imageCollection,
    PROMOIMAGES: promoServerCapabilities.imageCollection,
    CAREERTEAMIMAGES: careersTeamPersonServerCapabilities.imageCollection,
    COMPANYLOGOS: companyServerCapabilities.imageCollection,
    PRODUCTIMAGES: productServerCapabilities.imageCollection,
} as const satisfies Record<SpecialCollection, unknown>
