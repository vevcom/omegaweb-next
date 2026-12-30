import CollectionCard from './CollectionCard'
import SiteLink from '@/components/SiteLink/SiteLink'
import { imageCollectionRoutes } from '@/app/(omegaweb)/image-collections/routes'
import type { ExpandedImageCollection } from '@/services/images/subservice/types'

type PropTypes = {
    collection: ExpandedImageCollection,
    className?: string,
}

/**
 * A CollectionCard that navigates to the collection on click - for listing pages. CmsImageEditor
 * does not navigate on click, so it wraps the plain CollectionCard itself instead of using this.
 * The className, if given, sizes the link (the actual grid item) - CollectionCard fills it.
 */
export default function CollectionCardLink({ collection, className }: PropTypes) {
    return (
        <SiteLink to={linkToCollection(collection)} className={className}>
            <CollectionCard collection={collection} />
        </SiteLink>
    )
}

function linkToCollection({ special, name }: ExpandedImageCollection) {
    return special ? imageCollectionRoutes.special({ special }) : imageCollectionRoutes.dynamic({ name })
}
