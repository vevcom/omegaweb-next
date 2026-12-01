'use client'
import ImagePanel from '@/components/Image/ImagePanel/ImagePanel'
import { useSpecialImagePanels } from '@/components/Image/ImagePanel/useSpecialImagePanels'
import type { SpecialCollection } from '@/prisma-generated-pn-types'

const pageSize = 30

type PropTypes = {
    special: SpecialCollection,
}

/**
 * The client bridge between the server rendered special collection page and the ImagePanel: binds
 * the special collection into its own service's pager with a stable identity, once the session has
 * loaded, since a read of an owner in the contract form is refused until then. Special collections
 * are browsed only - no selection and no administration here.
 */
export default function SpecialCollectionPanel({ special }: PropTypes) {
    const { sessionLoading, panels } = useSpecialImagePanels()
    if (sessionLoading) return null

    return (
        <ImagePanel
            readPageOfImagesInCollectionAction={panels[special].readPageOfImagesInCollection}
            pageSize={pageSize}
            withImageDisplay
        />
    )
}
