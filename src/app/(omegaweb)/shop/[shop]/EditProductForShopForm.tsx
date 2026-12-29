'use client'
import { usePickText } from '#pickText'
import { CreateShopProductSubmitter, UpdateShopProductSubmitter } from '@/app/(omegaweb)/shop/ShopSubmitters'
import { UpdateProductInShopSubmitter } from '@/app/(omegaweb)/shop/products/ProductSubmitters'
import { texts } from '@/app/(omegaweb)/shop/texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ExtendedShop, ShopPageProduct } from '@/services/shop/shop/types'
import type { PopUpKeyType } from '@/contexts/PopUp'

/**
 * Creates a product on sale in the shop, or, given a product, changes how the shop sells it: its
 * price and whether it is on sale. What the product is can be changed from here too, as long as
 * no other shop sells it (see the product's update).
 */
export function EditProductForShopForm({
    shop,
    product,
    closePopUpOnSuccess,
}: {
    shop: Pick<ExtendedShop, 'id' | 'visibility'>,
    product?: ShopPageProduct,
    closePopUpOnSuccess?: PopUpKeyType,
}) {
    const pickText = usePickText()
    const productAuthorizerData = { visibility: shop.visibility, soldElsewhere: product?.soldElsewhere ?? false }

    if (!product) {
        return <Form.Form
            submitter={Submitter.bind(CreateShopProductSubmitter, {
                params: { shopId: shop.id },
                authorizerData: { visibility: shop.visibility },
            })}
            submitText={texts.createProduct}
            refreshOnSuccess
            closePopUpOnSuccess={closePopUpOnSuccess}
        />
    }

    return <>
        <Form.Form
            submitter={Submitter.bind(UpdateShopProductSubmitter, {
                params: { shopId: shop.id, productId: product.id },
                authorizerData: { visibility: shop.visibility },
            })}
            props={{ productName: product.name }}
            defaultValues={{ price: product.price / 100, active: product.active }}
            submitText={texts.update}
            refreshOnSuccess
            closePopUpOnSuccess={closePopUpOnSuccess}
        />
        <Form.Form
            submitter={Submitter.bind(UpdateProductInShopSubmitter, {
                params: { productId: product.id },
                authorizerData: productAuthorizerData,
            })}
            fallback={<p>{pickText(texts.changedFromCatalogue)}</p>}
            defaultValues={{
                name: product.name,
                description: product.description,
                barcode: product.barcode ?? '',
                suggestedPrice: product.suggestedPrice === null ? null : product.suggestedPrice / 100,
            }}
            submitText={texts.updateProduct}
            refreshOnSuccess
            closePopUpOnSuccess={closePopUpOnSuccess}
        />
    </>
}
