'use client'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { useSpecialCollectionsCache } from '@/contexts/ClientData'
import { promoClientCapabilities } from '@/capabilities/promo/clientCapabilities'
import { flairClientCapabilities } from '@/capabilities/flairs/clientCapabilities'
import { ombulClientCapabilities } from '@/capabilities/ombul/clientCapabilities'
import { careersTeamPersonClientCapabilities } from '@/capabilities/careers/team/persons/clientCapabilities'
import { standardImageCollectionClientCapabilities } from '@/capabilities/images/standard/clientCapabilities'
import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import { userClientCapabilities } from '@/capabilities/users/clientCapabilities'
import { companyClientCapabilities } from '@/capabilities/careers/companies/clientCapabilities'
import { useEffect, useMemo } from 'react'
import type { ReadPageOfImagesInCollectionAction } from './ImagePanel'
import type { ClientDataResult } from '@/contexts/ClientData'
import type { ActionReturn } from '@/services/actionTypes'
import type { specialCollectionContract } from '@/services/images/subservice/special/contract'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'
import type { SpecialCollection } from '@/prisma-generated-pn-types'

/**
 * The image panel of each special collection, keyed by the collection: whether the user may look
 * through it, decided for the session on the client, and its reads of the collection and of a page of
 * its images, each the same function while that stands. A read sends nothing while the user may not.
 * `sessionLoading` tells a refusal while the session loads from one that stands.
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
    return {
        sessionLoading: [
            flairImages, ombulCovers, promoImages, careerTeamImages, standardImages, committeeLogos, profileImages,
            companyLogos,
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
        },
    }
}

/** The special collections the user may look through, read once the session has loaded. */
export function useSpecialCollections(): ClientDataResult<'specialCollections', ExpandedImageCollection[]> {
    const { specialCollections, loadSpecialCollections } = useSpecialCollectionsCache()
    const { sessionLoading, panels } = useSpecialImagePanels()
    useEffect(() => {
        if (specialCollections !== null || sessionLoading) return
        void loadSpecialCollections(
            Object.values(panels).filter(panel => panel.authorized).map(panel => panel.readCollection)
        )
    }, [specialCollections, sessionLoading, panels, loadSpecialCollections])
    return specialCollections ?? { status: 'loading' }
}

export type SpecialImagePanel = {
    authorized: boolean,
    readCollection: () => Promise<ActionReturn<ExpandedImageCollection>>,
    readPageOfImagesInCollection: ReadPageOfImagesInCollectionAction<number>,
}

type SpecialCollectionCapabilities = ClientCapabilities.Of<
    typeof specialCollectionContract,
    'readCollection' | 'readPageOfImagesInCollection'
>

function useOwnedPanel(capabilities: SpecialCollectionCapabilities) {
    const collection = useAction(ClientCapabilities.under(capabilities, 'readCollection'))
    const { run: readPage } = useAction(ClientCapabilities.under(capabilities, 'readPageOfImagesInCollection'))
    const { authorized, sessionLoading, run: readCollection } = collection
    const panel = useMemo((): SpecialImagePanel => ({
        authorized,
        readCollection: () => readCollection({}),
        readPageOfImagesInCollection: page => readPage({
            params: { paging: { page } },
        }),
    }), [authorized, readCollection, readPage])
    return { sessionLoading, panel }
}
