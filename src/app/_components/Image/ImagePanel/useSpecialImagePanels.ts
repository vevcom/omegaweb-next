'use client'
import useAction from '@/hooks/useAction'
import useAuthorizer from '@/hooks/useAuthorizer'
import { useSpecialCollectionsCache } from '@/contexts/ClientData'
import { promoCapabilities } from '@/capabilities/promo/capabilities'
import { specialImagePanelAuth } from '@/services/images/specialPanels/auth'
import {
    readFlairImagesCollectionAction,
    readImagesPageInFlairImagesCollectionAction,
    readOmbulCoversCollectionAction,
    readImagesPageInOmbulCoversCollectionAction,
    readCommitteeLogosCollectionAction,
    readImagesPageInCommitteeLogosCollectionAction,
    readProfileImagesCollectionAction,
    readImagesPageInProfileImagesCollectionAction,
    readStandardImagesCollectionAction,
    readImagesPageInStandardImagesCollectionAction,
    readCareerTeamImagesCollectionAction,
    readImagesPageInCareerTeamImagesCollectionAction,
    readCompanyLogosCollectionAction,
    readImagesPageInCompanyLogosCollectionAction,
} from '@/services/images/specialPanels/actions'
import { useEffect, useMemo } from 'react'
import type { ReadPageOfImagesInCollectionAction } from './ImagePanel'
import type { ClientDataResult } from '@/contexts/ClientData'
import type { ImplementedCapabilities } from '@/hooks/useCapability'
import type { ActionReturn } from '@/services/actionTypes'
import type { specialCollectionContract } from '@/services/images/subservice/special/contract'
import type { ExpandedImageCollection, SpecialCollectionRule } from '@/services/images/subservice/types'
import type { SpecialCollection } from '@/prisma-generated-pn-types'

/**
 * The image panel of each special collection, keyed by the collection: whether the user may look
 * through it, decided for the session on the client, and its reads of the collection and of a page of
 * its images, each the same function while that stands. A read of an owner in the contract form sends
 * nothing while the user may not. `sessionLoading` tells a refusal while the session loads from one
 * that stands.
 */
export function useSpecialImagePanels(): { sessionLoading: boolean, panels: Record<SpecialCollection, SpecialImagePanel> } {
    const promoImages = useOwnedPanel(promoCapabilities.imageCollection)
    return {
        sessionLoading: promoImages.sessionLoading,
        panels: {
            FLAIRIMAGES: useUnmovedPanel('FLAIRIMAGES'),
            OMBULCOVERS: useUnmovedPanel('OMBULCOVERS'),
            COMMITTEELOGOS: useUnmovedPanel('COMMITTEELOGOS'),
            PROFILEIMAGES: useUnmovedPanel('PROFILEIMAGES'),
            STANDARDIMAGES: useUnmovedPanel('STANDARDIMAGES'),
            PROMOIMAGES: promoImages.panel,
            CAREERTEAMIMAGES: useUnmovedPanel('CAREERTEAMIMAGES'),
            COMPANYLOGOS: useUnmovedPanel('COMPANYLOGOS'),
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

type SpecialCollectionCapabilities = ImplementedCapabilities<
    typeof specialCollectionContract,
    'readCollection' | 'readPageOfImagesInCollection',
    SpecialCollectionRule
>

type UnmovedCollection = Exclude<SpecialCollection, 'PROMOIMAGES'>

const unmovedReads = {
    FLAIRIMAGES: {
        readCollection: readFlairImagesCollectionAction,
        readPageOfImagesInCollection: page => readImagesPageInFlairImagesCollectionAction({
            params: { paging: { page } },
        }),
    },
    OMBULCOVERS: {
        readCollection: readOmbulCoversCollectionAction,
        readPageOfImagesInCollection: page => readImagesPageInOmbulCoversCollectionAction({
            params: { paging: { page } },
        }),
    },
    COMMITTEELOGOS: {
        readCollection: readCommitteeLogosCollectionAction,
        readPageOfImagesInCollection: page => readImagesPageInCommitteeLogosCollectionAction({
            params: { paging: { page } },
        }),
    },
    PROFILEIMAGES: {
        readCollection: readProfileImagesCollectionAction,
        readPageOfImagesInCollection: page => readImagesPageInProfileImagesCollectionAction({
            params: { paging: { page } },
        }),
    },
    STANDARDIMAGES: {
        readCollection: readStandardImagesCollectionAction,
        readPageOfImagesInCollection: page => readImagesPageInStandardImagesCollectionAction({
            params: { paging: { page } },
        }),
    },
    CAREERTEAMIMAGES: {
        readCollection: readCareerTeamImagesCollectionAction,
        readPageOfImagesInCollection: page => readImagesPageInCareerTeamImagesCollectionAction({
            params: { paging: { page } },
        }),
    },
    COMPANYLOGOS: {
        readCollection: readCompanyLogosCollectionAction,
        readPageOfImagesInCollection: page => readImagesPageInCompanyLogosCollectionAction({
            params: { paging: { page } },
        }),
    },
} satisfies Record<UnmovedCollection, Omit<SpecialImagePanel, 'authorized'>>

function useOwnedPanel(capabilities: SpecialCollectionCapabilities) {
    const collection = useAction(capabilities.readCollection, {})
    const { run: readPage } = useAction(capabilities.readPageOfImagesInCollection, {})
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

function useUnmovedPanel(special: UnmovedCollection): SpecialImagePanel {
    const { authorized } = useAuthorizer({ authorizer: specialImagePanelAuth[special] })
    return useMemo(() => ({ authorized, ...unmovedReads[special] }), [authorized, special])
}
