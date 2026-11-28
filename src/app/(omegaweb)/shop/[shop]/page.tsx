import ShopUI from './ShopUI'
import UpdateShopForm from './UpdateShopForm'
import ConnectShopToLedgerForm from './ConnectShopToLedgerForm'
import ShopVisibilityAdmin from './ShopVisibilityAdmin'
import FindProductForm from './FindProductForm'
import { EditProductForShopForm } from './EditProductForShopForm'
import { administersShop } from './administersShop'
import CmsImage from '@/cms/CmsImage/CmsImage'
import { AddHeaderItemPopUp, SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage, withFallback } from '@/app/ServerPage'
import { capabilitiesToJsObject, runCapabilities } from '@/auth/authorizer/capabilities'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { Require } from '@/auth/authorizer/Require'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { purchaseAuth } from '@/services/shop/purchase/auth'
import { productAuth } from '@/services/shop/product/auth'
import { updateProductCmsImageAction } from '@/services/shop/product/actions'
import { configureAction } from '@/services/configureAction'
import { shopOperations } from '@/services/shop/shop/operations'
import { shopAuth } from '@/services/shop/shop/auth'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import type { PageOperationArgs, ServerPageSession } from '@/app/ServerPage'
import type { ExtendedShop, ShopPageProduct } from '@/services/shop/shop/types'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ shop: string }>) => {
        const shop = await shopOperations.read({ params: { shopId: parseInt(params.shop, 10) } })

        // The products to connect and the accounts feed the controls of those who administer the
        // shop, so they are loaded for no one else. Each falls back to empty rather than taking
        // the page down.
        const administers = administersShop(shop.visibility).auth(session).authorized
        const [unconnectedProducts, ledgerAccounts] = administers
            ? await Promise.all([
                withFallback(shopOperations.readProductsToConnect({ params: { shopId: shop.id } }), []),
                withFallback(ledgerAccountOperations.readAccessible({
                    params: { includeGroupAccounts: true, includeUserAccounts: false },
                }), []),
            ])
            : [[], []]

        return {
            shop,
            userId: session.user?.id ?? null,
            unconnectedProducts,
            ledgerAccounts,
        }
    },
    capabilities: (data, session) => ({
        canPurchase: session.user
            ? purchaseAuth.create.data({ userId: session.user.id, visibility: data.shop.visibility })
            : Require.user(),
        canUpdateShop: shopAuth.update.data({ visibility: data.shop.visibility }),
        canUpdateRegularLevel: shopAuth.updateRegularLevel.data({ visibility: data.shop.visibility }),
        canUpdateAdminLevel: shopAuth.updateAdminLevel.data({ visibility: data.shop.visibility }),
        canConnectToLedgerAccount: shopAuth.connectToLedgerAccount.data({
            visibility: data.shop.visibility,
            accounts: data.ledgerAccounts.map(account => account.ownership),
        }),
        canCreateProduct: shopAuth.createProduct.data({ visibility: data.shop.visibility }),
        canAddProduct: shopAuth.connectProduct.data({ visibility: data.shop.visibility }),
        canUpdateProduct: shopAuth.updateProduct.data({ visibility: data.shop.visibility }),
    }),
    metadata: (data) => ({ title: data.shop.name }),
    render: ({ data: { shop, userId, unconnectedProducts, ledgerAccounts }, capabilities, session }) => (
        <PageWrapper
            headerItem={
                <div className="flex items-center gap-[0.5rem]">
                    {(capabilities.canAddProduct.authorized || capabilities.canCreateProduct.authorized) && (
                        <AddHeaderItemPopUp popUpKey="addProductToShop" label="Produkt">
                            {capabilities.canAddProduct.authorized && (
                                <FindProductForm shopId={shop.id} products={unconnectedProducts} />
                            )}
                            {capabilities.canCreateProduct.authorized && (
                                <EditProductForShopForm shop={shop} closePopUpOnSuccess="addProductToShop" />
                            )}
                        </AddHeaderItemPopUp>
                    )}
                    {(
                        capabilities.canUpdateShop.authorized ||
                        capabilities.canConnectToLedgerAccount.authorized ||
                        capabilities.canUpdateRegularLevel.authorized ||
                        capabilities.canUpdateAdminLevel.authorized
                    ) && (
                        <SettingsHeaderItemPopUp scale={30} popUpKey="shopSettings">
                            {capabilities.canUpdateShop.authorized && <UpdateShopForm shop={shop} />}
                            {capabilities.canConnectToLedgerAccount.authorized && <>
                                <p>
                                    Konto: {shop.ledgerAccount
                                        ? (shop.ledgerAccount.name ?? `Konto ${shop.ledgerAccount.id}`)
                                        : 'ingen. Kjøp fungerer ikke før butikken er knyttet til en konto.'}
                                </p>
                                <ConnectShopToLedgerForm
                                    shopId={shop.id}
                                    currentLedgerAccountId={shop.ledgerAccountId}
                                    ledgerAccounts={ledgerAccounts}
                                />
                            </>}
                            <WithGroups fallback={<Skeleton className="h-60 w-full" />}>
                                <ShopVisibilityAdmin shop={shop} />
                            </WithGroups>
                        </SettingsHeaderItemPopUp>
                    )}
                </div>
            }
        >
            {shop.description && <p className="mt-0 mb-6 max-w-[70ch] text-m text-base-content/80">{shop.description}</p>}
            <ShopUI
                shop={shop}
                userId={userId}
                productImages={Object.fromEntries(shop.products.map(product => [
                    product.id,
                    <ProductImage key={product.id} shop={shop} product={product} session={session} />,
                ]))}
                capabilities={capabilitiesToJsObject({
                    canPurchase: capabilities.canPurchase,
                    canUpdateProduct: capabilities.canUpdateProduct,
                })}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

function ProductImage({ shop, product, session }: {
    shop: ExtendedShop,
    product: ShopPageProduct,
    session: ServerPageSession,
}) {
    return (
        <CmsImage
            cmsImage={product.image}
            updateCmsImageAction={configureAction(
                updateProductCmsImageAction,
                { implementationParams: { productId: product.id } },
            )}
            capabilities={runCapabilities(session, {
                // A product other shops sell too is the catalogue's to change, photo included (see productAuth.update).
                canEdit: productAuth.updateCmsImage.data({
                    visibility: product.soldElsewhere ? EMPTY_VISIBILITY : shop.visibility,
                }),
            })}
            width={400}
            alt={product.name}
            className="
                block! size-full
                [&_div]:size-full
                [&_img]:size-full [&_img]:object-cover [&_img]:transition-[scale] [&_img]:duration-500
                group-hover/card:[&_img]:scale-105
            "
        />
    )
}
