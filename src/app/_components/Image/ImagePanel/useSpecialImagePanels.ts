'use client'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { promoClientCapabilities } from '@/capabilities/promo/clientCapabilities'
import { flairClientCapabilities } from '@/capabilities/flairs/clientCapabilities'
import { ombulClientCapabilities } from '@/capabilities/ombul/clientCapabilities'
import { careersTeamPersonClientCapabilities } from '@/capabilities/careers/team/persons/clientCapabilities'
import { standardImageCollectionClientCapabilities } from '@/capabilities/images/standard/clientCapabilities'
import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import { userClientCapabilities } from '@/capabilities/users/clientCapabilities'
import { companyClientCapabilities } from '@/capabilities/careers/companies/clientCapabilities'
import { productClientCapabilities } from '@/capabilities/shop/product/clientCapabilities'
import { useMemo } from 'react'
import type { ReadPageOfImagesInCollectionAction } from './ImagePanel'
import type { specialCollectionContract } from '@/services/images/subservice/special/contract'
import type { SpecialCollection } from '@/prisma-generated-pn-types'

/**
 * The image panel of each special collection, keyed by the collection: its read of a page of its
 * images, the same function while the session's verdict stands. A read sends nothing while the user may
 * not look through the collection. `sessionLoading` tells a refusal while the session loads from one that stands.
 */
export function useSpecialImagePanels(): { sessionLoading: boolean, panels: Record<SpecialCollection, SpecialImagePanel> } {
    const flairImages = useOwnedPanel(ClientCapabilities.under(flairClientCapabilities, 'imageCollection'))
    const ombulCovers = useOwnedPanel(ClientCapabilities.under(ombulClientCapabilities, 'imageCollection'))
    const promoImages = useOwnedPanel(ClientCapabilities.under(promoClientCapabilities, 'imageCollection'))
    const careerTeamImages = useOwnedPanel(ClientCapabilities.under(careersTeamPersonClientCapabilities, 'imageCollection'))
    const standardImages = useOwnedPanel(
        ClientCapabilities.under(standardImageCollectionClientCapabilities, 'imageCollection'),
    )
    const committeeLogos = useOwnedPanel(ClientCapabilities.under(committeeClientCapabilities, 'imageCollection'))
    const profileImages = useOwnedPanel(ClientCapabilities.under(userClientCapabilities, 'imageCollection'))
    const companyLogos = useOwnedPanel(ClientCapabilities.under(companyClientCapabilities, 'imageCollection'))
    const productImages = useOwnedPanel(ClientCapabilities.under(productClientCapabilities, 'imageCollection'))
    return {
        sessionLoading: [
            flairImages, ombulCovers, promoImages, careerTeamImages, standardImages, committeeLogos, profileImages,
            companyLogos, productImages,
        ].some(owned => owned.sessionLoading),
        panels: {
            FLAIRIMAGES: flairImages.panel,
            OMBULCOVERS: ombulCovers.panel,
            COMMITTEELOGOS: committeeLogos.panel,
            PROFILEIMAGES: profileImages.panel,
            STANDARDIMAGES: standardImages.panel,
            PROMOIMAGES: promoImages.panel,
            CAREERTEAMIMAGES: careerTeamImages.panel,
            COMPANYLOGOS: companyLogos.panel,
            PRODUCTIMAGES: productImages.panel,
        },
    }
}

export type SpecialImagePanel = {
    readPageOfImagesInCollection: ReadPageOfImagesInCollectionAction<number>,
}

type SpecialCollectionCapabilities = ClientCapabilities.Of<typeof specialCollectionContract, 'readPageOfImagesInCollection'>

function useOwnedPanel(capabilities: SpecialCollectionCapabilities) {
    const { sessionLoading, run: readPage } = useAction(
        ClientCapabilities.under(capabilities, 'readPageOfImagesInCollection')
    )
    const panel = useMemo((): SpecialImagePanel => ({
        readPageOfImagesInCollection: page => readPage({
            params: { paging: { page } },
        }),
    }), [readPage])
    return { sessionLoading, panel }
}
