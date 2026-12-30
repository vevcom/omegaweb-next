import UploadProductImageForm from './UploadProductImageForm'
import CmsImage from '@/cms/CmsImage/CmsImage'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { productClientCapabilities } from '@/capabilities/shop/product/clientCapabilities'
import type { ExpandedCmsImage } from '@/cms/images/types'
import type { PropTypes as UploadPropTypes } from './UploadProductImageForm'

type PropTypes = UploadPropTypes & {
    product: { image: ExpandedCmsImage },
    className?: string,
}

/** The photo of a product, filling its frame, changed in edit mode by those who may change the product. */
export default function ProductImage({ product, authorizerData, className = '' }: PropTypes) {
    return (
        <CmsImage
            cmsImage={product.image}
            width={400}
            alt={product.name}
            capability={ClientCapabilities.bind(
                ClientCapabilities.under(productClientCapabilities, 'updateCmsImage'),
                {
                    implementationParams: { productId: product.id },
                    authorizerData: { ...authorizerData, ...noImagePicked },
                },
            )}
            ownCollection={{
                special: 'PRODUCTIMAGES',
                uploadForm: (
                    <UploadProductImageForm
                        product={{ id: product.id, name: product.name }}
                        authorizerData={authorizerData}
                    />
                ),
            }}
            className={`
                block! size-full
                [&_div]:size-full
                [&_img]:size-full [&_img]:object-cover
                ${className}
            `}
        />
    )
}
