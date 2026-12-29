'use client'
import FormHeading from '@/app/(omegaweb)/shop/FormHeading'
import { texts } from '@/app/(omegaweb)/shop/texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'
import type { LanguageText } from '@/lib/languages'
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
    <FormHeading>{texts.theProduct}</FormHeading>
    <Field kind="string" name="name" label={texts.name} />
    <Field kind="string" name="description" label={texts.description} />
    <Field kind="string" name="barcode" label={texts.barcode} />
    <Field
        kind="number"
        name="suggestedPrice"
        label={texts.suggestedPriceElsewhere}
        step={0.01}
        min={1}
    />
</>)

/** The fields of a product in the catalogue, which creating and updating take alike. */
function ProductFields({ members: { Field } }: { members: ProductMembers }) {
    return <>
        <Field kind="string" name="name" label={texts.name} />
        <Field kind="string" name="description" label={texts.description} />
        <Field kind="string" name="barcode" label={texts.barcode} />
        <Field kind="number" name="suggestedPrice" label={texts.suggestedPrice} step={0.01} min={1} />
    </>
}

// Written out by use, since the `Field` of any form fits one typed by another's, also without these names.
type ProductMembers = {
    Field: & ((props: { kind: 'string', name: 'name' | 'description' | 'barcode', label: LanguageText }) => ReactNode)
        & ((props: { kind: 'number', name: 'suggestedPrice', label: LanguageText, step: number, min: number }) => ReactNode),
}
