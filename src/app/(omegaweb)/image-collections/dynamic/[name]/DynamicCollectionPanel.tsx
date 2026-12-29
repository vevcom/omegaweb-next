'use client'
import CollectionAdmin from './CollectionAdmin'
import ImageAdmin from './ImageAdmin'
import { imageCollectionVisibility } from '@/app/(omegaweb)/image-collections/imageCollectionVisibility'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import ImagePanel from '@/components/Image/ImagePanel/ImagePanel'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import useAction from '@/hooks/capabilities/useAction'
import { dynamicImageClientCapabilities } from '@/capabilities/images/dynamic/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { useCallback, useState } from 'react'
import type { ImagePanelCursor } from '@/components/Image/ImagePanel/ImagePanel'
import type { Page } from '@/lib/paging/types'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'

const pageSize = 30

type PropTypes = {
    collection: ExpandedImageCollection,
    doubleLevelVisibility: DoubleLevelVisibilityMatrix,
}

/**
 * The client bridge between the server rendered collection page and the ImagePanel: binds the
 * collection into the dynamic pager (a lambda the server page cannot create itself) with a stable
 * identity per collection, once the session has loaded, since the read is refused until then.
 * Uploads remount the panel through its key, since new images invalidate every loaded page.
 *
 * It owns the PageWrapper rather than the server page because the admin controls live in the
 * wrapper's header slot while the panel they refresh lives in its body - the two slots have to sit
 * inside the same client component to share the refresh callback.
 */
export default function DynamicCollectionPanel({ collection, doubleLevelVisibility }: PropTypes) {
    const [panelGeneration, setPanelGeneration] = useState(0)

    const { sessionLoading, run } = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(
            ClientCapabilities.under(dynamicImageClientCapabilities, 'imageCollection'),
            'readPageOfImagesInCollection',
        ),
        { authorizerData: { visibility: doubleLevelVisibility } },
    ))
    const readPageOfImagesInCollectionAction = useCallback(
        (page: Page<typeof pageSize, ImagePanelCursor>) => run({
            params: {
                paging: { page },
                collectionId: collection.id,
            },
        }),
        [run, collection.id]
    )

    return (
        <PageWrapper
            headerItem={
                <CollectionAdmin
                    collection={collection}
                    doubleLevelVisibility={doubleLevelVisibility}
                    refreshImages={() => setPanelGeneration(generation => generation + 1)}
                />
            }
        >
            <PageTitleSetter title={collection.name} />
            <div className="flex flex-col gap-1 mb-4">
                {collection.description && <p className="text-m text-base-content/80">{collection.description}</p>}
                <imageCollectionVisibility.Description doubleLevelVisibility={doubleLevelVisibility} />
            </div>
            <main>
                {!sessionLoading && (
                    <ImagePanel
                        key={panelGeneration}
                        readPageOfImagesInCollectionAction={readPageOfImagesInCollectionAction}
                        pageSize={pageSize}
                        withImageDisplay
                        renderImageAdmin={(image, { replace, remove }) => (
                            <ImageAdmin
                                image={image}
                                doubleLevelVisibility={doubleLevelVisibility}
                                onUpdated={replace}
                                onDestroyed={remove}
                            />
                        )}
                    />
                )}
            </main>
        </PageWrapper>
    )
}
