'use client'
import { shopVisibility } from './shopVisibility'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'
import { shopRoutes } from '@/app/(omegaweb)/shop/routes'
import { ledgerAccountName } from '@/services/ledger/accounts/ledgerAccountName'
import type { LedgerAccount, Product } from '@/prisma-generated-pn-types'

export const CreateShopSubmitter = Submitter.fromCapability(
    {
        capability: shopCapabilities.create,
        kinds: shopVisibility.kinds,
        navigateOnSuccess: (saved, navigateWith, shop) => shopRoutes.shop(shop).href,
    },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Butikk" />
        <Field kind="string" name="description" label="Beskrivelse" />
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
    <Field kind="string" name="name" label="Butikk" />
    <Field kind="string" name="description" label="Beskrivelse" />
</>)

export const ConnectShopToLedgerSubmitter = Submitter.fromCapability(
    { capability: shopCapabilities.connectToLedgerAccount },
    ({ Field }) => ({ ledgerAccounts }: { ledgerAccounts: Pick<LedgerAccount, 'id' | 'name'>[] }) => <Field
        kind="select"
        name="ledgerAccountId"
        label="Konto"
        options={ledgerAccounts.map(account => ({
            label: ledgerAccountName(account),
            value: account.id,
        }))}
    />,
)

export const CreateShopProductSubmitter = Submitter.fromCapability({
    capability: shopCapabilities.createProduct,
}, ({ Field }) => <>
    <h3>Nytt produkt</h3>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="description" label="Beskrivelse" />
    <Field kind="string" name="barcode" label="Strekkode" />
    <Field kind="number" name="price" label="Pris" step={0.01} min={1} />
    <Form.Text className="text-s text-base-content/80">
        Bilde legges til på produktkortet når produktet er laget.
    </Form.Text>
</>)

export const ConnectShopProductSubmitter = Submitter.fromCapability(
    { capability: shopCapabilities.connectProduct },
    ({ Field }) => ({ products }: { products: Pick<Product, 'id' | 'name'>[] }) => <>
        <h3>Eksisterende produkt</h3>
        <Field kind="select" name="productId" label="Produkt" options={products.map(product => ({
            label: product.name,
            value: product.id,
        }))} />
        <Field
            kind="number"
            name="optionalPrice"
            label="Pris (tom for produktets foreslåtte pris)"
            step={0.01}
            min={1}
        />
    </>,
)

export const UpdateShopProductSubmitter = Submitter.fromCapability(
    { capability: shopCapabilities.updateProduct },
    ({ Field }) => ({ productName }: { productName: string }) => <>
        <h3>{productName} i butikken</h3>
        <Field kind="number" name="price" label="Pris" step={0.01} min={1} />
        <Field kind="boolean" name="active" label="Aktiv" />
    </>,
)
