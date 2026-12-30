'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import ImageUploadFields from '@/components/Image/ImageUploadFields'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'
import type { ReactNode } from 'react'

const updateProductConfig = { capability: productCapabilities.update }

export const CreateProductSubmitter = Submitter.fromCapability(
    { capability: productCapabilities.create },
    members => <ProductFields members={members} />,
)

export const UpdateProductSubmitter = Submitter.fromCapability(
    updateProductConfig,
    members => <ProductFields members={members} />,
)

/** The product as a shop shows it beside how the shop sells it, which other shops' suggested price is for. */
export const UpdateProductInShopSubmitter = Submitter.fromCapability(updateProductConfig, ({ Field }) => <>
    <h3>Produktet</h3>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="description" label="Beskrivelse" />
    <Field kind="string" name="barcode" label="Strekkode" />
    <Field
        kind="number"
        name="suggestedPrice"
        label="Foreslått pris for andre butikker"
        step={0.01}
        min={1}
    />
</>)

export const UploadProductImageSubmitter = Submitter.fromCapability(
    { capability: productCapabilities.uploadImage },
    members => <ImageUploadFields members={members} />,
)

/** The fields of a product in the catalogue, which creating and updating take alike. */
function ProductFields({ members: { Field } }: { members: ProductMembers }) {
    return <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="description" label="Beskrivelse" />
        <Field kind="string" name="barcode" label="Strekkode" />
        <Field kind="number" name="suggestedPrice" label="Foreslått pris" step={0.01} min={1} />
    </>
}

// Written out by use, since the `Field` of any form fits one typed by another's, also without these names.
type ProductMembers = {
    Field: & ((props: { kind: 'string', name: 'name' | 'description' | 'barcode', label: string }) => ReactNode)
        & ((props: { kind: 'number', name: 'suggestedPrice', label: string, step: number, min: number }) => ReactNode),
}
