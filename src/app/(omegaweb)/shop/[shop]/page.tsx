import ShopUI from './ShopUI'
import UpdateShopForm from './UpdateShopForm'
import ConnectShopToLedgerForm from './ConnectShopToLedgerForm'
import ShopVisibilityAdmin from './ShopVisibilityAdmin'
import FindProductForm from './FindProductForm'
import { EditProductForShopForm } from './EditProductForShopForm'
import { administersShop } from './administersShop'
import { CreateShopProductSubmitter, UpdateShopSubmitter } from '@/app/(omegaweb)/shop/ShopSubmitters'
import CmsImage from '@/cms/CmsImage/CmsImage'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { AddHeaderItemPopUp, SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { serverPage, withFallback } from '@/app/ServerPage'
import { allowedToJsObject } from '@/auth/authorizer/capabilities'
import { ledgerAccountServerCapabilities } from '@/capabilities/ledger/accounts/serverCapabilities'
import { shopServerCapabilities } from '@/capabilities/shop/shop/serverCapabilities'
import { purchaseCapabilities } from '@/capabilities/shop/purchase/capabilities'
import { productClientCapabilities } from '@/capabilities/shop/product/clientCapabilities'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { ExtendedShop, ShopPageProduct } from '@/services/shop/shop/types'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ shop: string }>) => {
        const shop = await shopServerCapabilities.read({ params: { shopId: parseInt(params.shop, 10) } })

        // The products to connect and the accounts feed the controls of those who administer the
        // shop, so they are loaded for no one else. Each falls back to empty rather than taking
        // the page down.
        const administers = administersShop(session, shop.visibility)
        const [unconnectedProducts, ledgerAccounts] = administers
            ? await Promise.all([
                withFallback(shopServerCapabilities.readProductsToConnect({ params: { shopId: shop.id } }), []),
                withFallback(ledgerAccountServerCapabilities.readAccessible({
                    params: { includeGroupAccounts: true, includeUserAccounts: false },
                }), []),
            ])
            : [[], []]

        return {
            shop,
            userId: session.user?.id ?? null,
            administers,
            unconnectedProducts,
            ledgerAccounts,
        }
    },
    capabilities: (data, session) => ({
        purchase: {
            capability: purchaseCapabilities.create,
            authorizerData: session.user ? { userId: session.user.id, visibility: data.shop.visibility } : null,
        },
    }),
    metadata: (data) => ({ title: data.shop.name }),
    render: ({ data: { shop, userId, administers, unconnectedProducts, ledgerAccounts }, allowed }) => (
        <PageWrapper
            headerItem={
                <div className="flex items-center gap-[0.5rem]">
                    {/* Connecting a product and making one have one authorizer, the shop's admin level. */}
                    <Form.Allowed
                        submitter={Submitter.bind(CreateShopProductSubmitter, {
                            authorizerData: { visibility: shop.visibility },
                        })}
                    >
                        <AddHeaderItemPopUp popUpKey="addProductToShop" label="Produkt">
                            <FindProductForm shop={shop} products={unconnectedProducts} />
                            <EditProductForShopForm shop={shop} closePopUpOnSuccess="addProductToShop" />
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                    {/* Every setting is the shop's admin level, and the ledger account asks for more. */}
                    <Form.Allowed
                        submitter={Submitter.bind(UpdateShopSubmitter, { authorizerData: { visibility: shop.visibility } })}
                    >
                        <SettingsHeaderItemPopUp
                            scale={30}
                            popUpKey="shopSettings"
                            ariaLabel={`Innstillinger for ${shop.name}`}
                        >
                            <UpdateShopForm shop={shop} />
                            <ConnectShopToLedgerForm shop={shop} ledgerAccounts={ledgerAccounts} />
                            <div className="mobile:min-w-[350px]">
                                <WithGroups when={administers} fallback={<Skeleton className="h-60 w-full" />}>
                                    <ShopVisibilityAdmin shop={shop} />
                                </WithGroups>
                            </div>
                        </SettingsHeaderItemPopUp>
                    </Form.Allowed>
                </div>
            }
        >
            {shop.description && <p className="mt-0 mb-6 max-w-[70ch] text-m text-base-content/80">{shop.description}</p>}
            <ShopUI
                shop={shop}
                userId={userId}
                productImages={Object.fromEntries(shop.products.map(product => [
                    product.id,
                    <ProductImage key={product.id} shop={shop} product={product} />,
                ]))}
                allowed={allowedToJsObject(allowed)}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

function ProductImage({ shop, product }: { shop: Pick<ExtendedShop, 'visibility'>, product: ShopPageProduct }) {
    return (
        <CmsImage
            cmsImage={product.image}
            width={400}
            alt={product.name}
            capability={ClientCapabilities.bind(
                ClientCapabilities.under(productClientCapabilities, 'updateCmsImage'),
                {
                    implementationParams: { productId: product.id },
                    authorizerData: {
                        visibility: shop.visibility,
                        soldElsewhere: product.soldElsewhere,
                        ...noImagePicked,
                    },
                },
            )}
            className="
                block! size-full
                [&_div]:size-full
                [&_img]:size-full [&_img]:object-cover [&_img]:transition-[scale] [&_img]:duration-500
                group-hover/card:[&_img]:scale-105
            "
        />
    )
}
