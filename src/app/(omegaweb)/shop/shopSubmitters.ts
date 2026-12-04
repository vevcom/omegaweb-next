'use client'
import { shopVisibility } from './shopVisibility'
import { Form } from '@/components/Form/Declared/Form'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: CreateShopSubmitter,
    Field: CreateShopField,
    Allowed: CreateShopAllowed,
} = Form.Submitter({
    capability: shopCapabilities.create,
    kinds: shopVisibility.kinds,
    navigateOnSuccess: (saved, shopsHref: AppHref, shop) => appHref(`${shopsHref}/${shop.id}`),
})

export const {
    Submitter: UpdateShopSubmitter,
    Field: UpdateShopField,
    Allowed: UpdateShopAllowed,
} = Form.Submitter({
    capability: shopCapabilities.update,
})

export const {
    Submitter: ConnectShopToLedgerSubmitter,
    Field: ConnectShopToLedgerField,
    Allowed: ConnectShopToLedgerAllowed,
} = Form.Submitter({
    capability: shopCapabilities.connectToLedgerAccount,
})

export const {
    Submitter: CreateShopProductSubmitter,
    Field: CreateShopProductField,
    Allowed: CreateShopProductAllowed,
} = Form.Submitter({
    capability: shopCapabilities.createProduct,
})

export const { Submitter: ConnectShopProductSubmitter, Field: ConnectShopProductField } = Form.Submitter({
    capability: shopCapabilities.connectProduct,
})

export const {
    Submitter: UpdateShopProductSubmitter,
    Field: UpdateShopProductField,
    Allowed: UpdateShopProductAllowed,
} = Form.Submitter({
    capability: shopCapabilities.updateProduct,
})
