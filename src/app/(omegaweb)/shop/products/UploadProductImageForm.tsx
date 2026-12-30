'use client'
import { UploadProductImageSubmitter } from './ProductSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { Product } from '@/prisma-generated-pn-types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'

export type PropTypes = {
    product: Pick<Product, 'id' | 'name'>,
    /** That of who may change the product. */
    authorizerData: { visibility: DoubleLevelVisibilityMatrix | null, soldElsewhere: boolean },
}

/** Uploads a photo of the product, which is then the one it has. */
export default function UploadProductImageForm({ product, authorizerData }: PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(UploadProductImageSubmitter, {
                params: { productId: product.id },
                authorizerData,
            })}
            title="Last opp nytt bilde"
            submitText="Last opp"
            refreshOnSuccess
            defaultValues={{
                imageName: product.name.slice(0, 50),
                imageAlt: product.name.slice(0, 100),
                imageLicenseId: null,
            }}
        />
    )
}
