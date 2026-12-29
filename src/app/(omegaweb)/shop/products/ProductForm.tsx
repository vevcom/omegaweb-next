'use client'
import { CreateProductSubmitter, UpdateProductSubmitter } from './ProductSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { amountInKroner } from '@/lib/currency/convert'
import type { Product } from '@/prisma-generated-pn-types'

/** A product of the catalogue, created or changed by SHOP_ADMIN. */
export default function ProductForm({
    product
}: {
    product?: Product & { ShopProduct: unknown[] }
}) {
    if (!product) {
        return <Form.Form
            submitter={CreateProductSubmitter}
            submitText="Lag nytt produkt"
            refreshOnSuccess
            closePopUpOnSuccess="createProduct"
        />
    }

    return <Form.Form
        submitter={Submitter.bind(UpdateProductSubmitter, {
            params: { productId: product.id },
            authorizerData: { visibility: null, soldElsewhere: product.ShopProduct.length > 0 },
        })}
        defaultValues={{
            name: product.name,
            description: product.description,
            barcode: product.barcode ?? '',
            suggestedPrice: product.suggestedPrice ? amountInKroner(product.suggestedPrice) : null,
        }}
        submitText="Oppdater produkt"
        refreshOnSuccess
    />
}
