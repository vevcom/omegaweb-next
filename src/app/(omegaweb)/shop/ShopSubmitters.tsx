'use client'
import { shopVisibility } from './shopVisibility'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PickedText from '@/components/UI/PickedText'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'
import { appHref } from '@/lib/sites/href'
import type { LedgerAccount, Product } from '@/prisma-generated-pn-types'

export const CreateShopSubmitter = Submitter.fromCapability(
    {
        capability: shopCapabilities.create,
        kinds: shopVisibility.kinds,
        navigateOnSuccess: (saved, navigateWith, shop) => appHref(`/shop/${shop.id}`),
    },
    ({ Field }) => <>
        <Field kind="string" name="name" label={texts.shop} />
        <Field kind="string" name="description" label={texts.description} />
        {/*
          * The levels are collected here rather than after the fact: a shop created with an empty
          * admin level would be administrable by anyone until it was narrowed.
          */}
        <div className="flex flex-col gap-[0.5rem]">
            <h3>{shopVisibility.admin.heading}</h3>
            <Field kind="adminVisibility" name="visibilityAdminRequirements" />
            <h3>{shopVisibility.regular.heading}</h3>
            <Field kind="regularVisibility" name="visibilityRegularRequirements" />
        </div>
    </>,
)

export const UpdateShopSubmitter = Submitter.fromCapability({ capability: shopCapabilities.update }, ({ Field }) => <>
    <Field kind="string" name="name" label={texts.shop} />
    <Field kind="string" name="description" label={texts.description} />
</>)

export const ConnectShopToLedgerSubmitter = Submitter.fromCapability(
    { capability: shopCapabilities.connectToLedgerAccount },
    ({ Field }) => ({ ledgerAccounts }: { ledgerAccounts: Pick<LedgerAccount, 'id' | 'name'>[] }) => <Field
        kind="select"
        name="ledgerAccountId"
        label={texts.account}
        options={ledgerAccounts.map(account => ({
            label: account.name ?? `Konto ${account.id}`,
            value: account.id,
        }))}
    />,
)

export const CreateShopProductSubmitter = Submitter.fromCapability({
    capability: shopCapabilities.createProduct,
}, ({ Field }) => <>
    <h3><PickedText>{texts.newProduct}</PickedText></h3>
    <Field kind="string" name="name" label={texts.name} />
    <Field kind="string" name="description" label={texts.description} />
    <Field kind="string" name="barcode" label={texts.barcode} />
    <Field kind="number" name="price" label={texts.price} step={0.01} min={1} />
    <Form.Text className="text-s text-base-content/80">{texts.imageComesLater}</Form.Text>
</>)

export const ConnectShopProductSubmitter = Submitter.fromCapability(
    { capability: shopCapabilities.connectProduct },
    ({ Field }) => ({ products }: { products: Pick<Product, 'id' | 'name'>[] }) => <>
        <h3><PickedText>{texts.existingProduct}</PickedText></h3>
        <Field kind="select" name="productId" label={texts.product} options={products.map(product => ({
            label: product.name,
            value: product.id,
        }))} />
        <Field
            kind="number"
            name="optionalPrice"
            label={texts.optionalPrice}
            step={0.01}
            min={1}
        />
    </>,
)

export const UpdateShopProductSubmitter = Submitter.fromCapability(
    { capability: shopCapabilities.updateProduct },
    ({ Field }) => ({ productName }: { productName: string }) => <>
        <h3><PickedText>{texts.inTheShop(productName)}</PickedText></h3>
        <Field kind="number" name="price" label={texts.price} step={0.01} min={1} />
        <Field kind="boolean" name="active" label={texts.active} />
    </>,
)
