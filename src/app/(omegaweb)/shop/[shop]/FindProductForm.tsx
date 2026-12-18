'use client'
import { ConnectShopProductField, ConnectShopProductSubmitter } from '@/app/(omegaweb)/shop/shopSubmitters'
import type { Product } from '@/prisma-generated-pn-types'
import type { ExtendedShop } from '@/services/shop/shop/types'

/** Puts a product the shop does not sell yet on sale there. Nothing to pick from, nothing shown. */
export default function FindProductForm({
    shop,
    products,
}: {
    shop: Pick<ExtendedShop, 'id' | 'visibility'>,
    products: Pick<Product, 'id' | 'name'>[]
}) {
    if (products.length === 0) return null

    return <ConnectShopProductSubmitter
        params={{ shopId: shop.id }}
        authorizerData={{ visibility: shop.visibility }}
        submitText="Legg til produkt"
        refreshOnSuccess
        closePopUpOnSuccess="addProductToShop"
    >
        <h3>Eksisterende produkt</h3>
        <ConnectShopProductField kind="select" name="productId" label="Produkt" options={products.map(product => ({
            label: product.name,
            value: product.id,
        }))} />
        <ConnectShopProductField
            kind="number"
            name="optionalPrice"
            label="Pris (tom for produktets foreslåtte pris)"
            step={0.01}
            min={1}
        />
    </ConnectShopProductSubmitter>
}
