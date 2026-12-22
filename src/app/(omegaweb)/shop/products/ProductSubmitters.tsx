'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'

const updateProductConfig = { capability: productCapabilities.update }

export const CreateProductSubmitter = Submitter.fromCapability({ capability: productCapabilities.create }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="description" label="Beskrivelse" />
    <Field kind="string" name="barcode" label="Strekkode" />
    <Field kind="number" name="suggestedPrice" label="Foreslått pris" step={0.01} min={1} />
</>)

export const UpdateProductSubmitter = Submitter.fromCapability(updateProductConfig, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="description" label="Beskrivelse" />
    <Field kind="string" name="barcode" label="Strekkode" />
    <Field kind="number" name="suggestedPrice" label="Foreslått pris" step={0.01} min={1} />
</>)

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
