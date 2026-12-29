'use client'
import { ConnectShopProductSubmitter } from '@/app/(omegaweb)/shop/ShopSubmitters'
import { texts } from '@/app/(omegaweb)/shop/texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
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

    return <Form.Form
        submitter={Submitter.bind(ConnectShopProductSubmitter, {
            params: { shopId: shop.id },
            authorizerData: { visibility: shop.visibility },
        })}
        submitText={texts.addProduct}
        refreshOnSuccess
        closePopUpOnSuccess="addProductToShop"
        props={{ products }}
    />
}
