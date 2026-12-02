'use client'
import {
    CreateProductField,
    CreateProductSubmitter,
    UpdateProductField,
    UpdateProductSubmitter,
} from './productSubmitters'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import type { Product } from '@/prisma-generated-pn-types'

/** A product of the catalogue, created or changed by SHOP_ADMIN, who passes any shop's level. */
export default function ProductForm({
    product
}: {
    product?: Product
}) {
    if (!product) {
        return <CreateProductSubmitter submitText="Lag nytt produkt" refreshOnSuccess>
            <CreateProductField kind="string" name="name" label="Navn" />
            <CreateProductField kind="string" name="description" label="Beskrivelse" />
            <CreateProductField kind="string" name="barcode" label="Strekkode" />
            <CreateProductField kind="number" name="suggestedPrice" label="Foreslått pris" step={0.01} min={1} />
        </CreateProductSubmitter>
    }

    return <UpdateProductSubmitter
        params={{ productId: product.id }}
        authorizerData={{ visibility: EMPTY_VISIBILITY }}
        defaultValues={{
            name: product.name,
            description: product.description,
            barcode: product.barcode ?? '',
            suggestedPrice: product.suggestedPrice ? product.suggestedPrice / 100 : null,
        }}
        submitText="Oppdater produkt"
        refreshOnSuccess
    >
        <UpdateProductField kind="string" name="name" label="Navn" />
        <UpdateProductField kind="string" name="description" label="Beskrivelse" />
        <UpdateProductField kind="string" name="barcode" label="Strekkode" />
        <UpdateProductField kind="number" name="suggestedPrice" label="Foreslått pris" step={0.01} min={1} />
    </UpdateProductSubmitter>
}
