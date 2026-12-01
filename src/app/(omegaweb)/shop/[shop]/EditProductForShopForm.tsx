'use client'
import {
    CreateShopProductField,
    CreateShopProductSubmitter,
    UpdateShopProductField,
    UpdateShopProductSubmitter,
} from '@/app/(omegaweb)/shop/shopSubmitters'
import { UpdateProductField, UpdateProductSubmitter } from '@/app/(omegaweb)/shop/products/productSubmitters'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import useAuthorizer from '@/hooks/useAuthorizer'
import { Form } from '@/components/Form/Declared/Form'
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
    const productRuleData = { visibility: product?.soldElsewhere ? EMPTY_VISIBILITY : shop.visibility }
    const canUpdateDetails = useAuthorizer({
        capability: productCapabilities.update,
        authorizerData: productRuleData,
    }).authorized

    if (!product) {
        return <CreateShopProductSubmitter
            params={{ shopId: shop.id }}
            authorizerData={{ visibility: shop.visibility }}
            submitText="Lag nytt produkt"
            refreshOnSuccess
            closePopUpOnSuccess={closePopUpOnSuccess}
        >
            <h3>Nytt produkt</h3>
            <CreateShopProductField kind="string" name="name" label="Navn" />
            <CreateShopProductField kind="string" name="description" label="Beskrivelse" />
            <CreateShopProductField kind="string" name="barcode" label="Strekkode" />
            <CreateShopProductField kind="number" name="price" label="Pris" step={0.01} min={1} />
            <Form.Text className="text-s text-base-content/80">
                Bilde legges til på produktkortet når produktet er laget.
            </Form.Text>
        </CreateShopProductSubmitter>
    }

    return <>
        <UpdateShopProductSubmitter
            params={{ shopId: shop.id, productId: product.id }}
            authorizerData={{ visibility: shop.visibility }}
            defaultValues={{ price: product.price / 100, active: product.active }}
            submitText="Oppdater"
            refreshOnSuccess
            closePopUpOnSuccess={closePopUpOnSuccess}
        >
            <h3>{product.name} i butikken</h3>
            <UpdateShopProductField kind="number" name="price" label="Pris" step={0.01} min={1} />
            <UpdateShopProductField kind="boolean" name="active" label="Aktiv" />
        </UpdateShopProductSubmitter>
        {canUpdateDetails ? (
            <UpdateProductSubmitter
                params={{ productId: product.id }}
                authorizerData={productRuleData}
                defaultValues={{
                    name: product.name,
                    description: product.description,
                    barcode: product.barcode ?? '',
                    suggestedPrice: product.suggestedPrice === null ? null : product.suggestedPrice / 100,
                }}
                submitText="Oppdater produkt"
                refreshOnSuccess
                closePopUpOnSuccess={closePopUpOnSuccess}
            >
                <h3>Produktet</h3>
                <UpdateProductField kind="string" name="name" label="Navn" />
                <UpdateProductField kind="string" name="description" label="Beskrivelse" />
                <UpdateProductField kind="string" name="barcode" label="Strekkode" />
                <UpdateProductField
                    kind="number"
                    name="suggestedPrice"
                    label="Foreslått pris for andre butikker"
                    step={0.01}
                    min={1}
                />
            </UpdateProductSubmitter>
        ) : (
            <p>Produktet selges også i andre butikker, så navn, beskrivelse og strekkode endres fra produktkatalogen.</p>
        )}
    </>
}
