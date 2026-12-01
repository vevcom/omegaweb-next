import ShopUI from './ShopUI'
import UpdateShopForm from './UpdateShopForm'
import ConnectShopToLedgerForm from './ConnectShopToLedgerForm'
import ShopVisibilityAdmin from './ShopVisibilityAdmin'
import FindProductForm from './FindProductForm'
import { EditProductForShopForm } from './EditProductForShopForm'
import { administersShop } from './administersShop'
import { AddHeaderItemPopUp, SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage, withFallback } from '@/app/ServerPage'
import { allowedToJsObject } from '@/auth/authorizer/capabilities'
import { Require } from '@/auth/authorizer/Require'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { purchaseAuth } from '@/services/shop/purchase/auth'
import { shopOperations } from '@/services/shop/shop/operations'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ shop: string }>) => {
        const shop = await shopOperations.read({ params: { shopId: parseInt(params.shop, 10) } })

        // The products to connect and the accounts feed the controls of those who administer the
        // shop, so they are loaded for no one else. Each falls back to empty rather than taking
        // the page down.
        const administers = administersShop(session, shop.visibility)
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
    capabilities: (data, session) => {
        const authorizerData = { visibility: data.shop.visibility }
        return {
            purchase: session.user
                ? purchaseAuth.create.data({ userId: session.user.id, visibility: data.shop.visibility })
                : Require.user(),
            updateShop: { capability: shopCapabilities.update, authorizerData },
            updateRegularLevel: { capability: shopCapabilities.visibility.updateRegularLevel, authorizerData },
            updateAdminLevel: { capability: shopCapabilities.visibility.updateAdminLevel, authorizerData },
            connectToLedgerAccount: {
                capability: shopCapabilities.connectToLedgerAccount,
                authorizerData: { ...authorizerData, accounts: data.ledgerAccounts.map(account => account.ownership) },
            },
            createProduct: { capability: shopCapabilities.createProduct, authorizerData },
            addProduct: { capability: shopCapabilities.connectProduct, authorizerData },
            updateProduct: { capability: shopCapabilities.updateProduct, authorizerData },
        }
    },
    metadata: (data) => ({ title: data.shop.name }),
    render: ({ data: { shop, userId, unconnectedProducts, ledgerAccounts }, allowed }) => (
        <PageWrapper
            headerItem={
                <div className="flex items-center gap-[0.5rem]">
                    {(allowed.addProduct.authorized || allowed.createProduct.authorized) && (
                        <AddHeaderItemPopUp popUpKey="addProductToShop" label="Produkt">
                            {allowed.addProduct.authorized && (
                                <FindProductForm shop={shop} products={unconnectedProducts} />
                            )}
                            {allowed.createProduct.authorized && (
                                <EditProductForShopForm shop={shop} closePopUpOnSuccess="addProductToShop" />
                            )}
                        </AddHeaderItemPopUp>
                    )}
                    {(
                        allowed.updateShop.authorized ||
                        allowed.connectToLedgerAccount.authorized ||
                        allowed.updateRegularLevel.authorized ||
                        allowed.updateAdminLevel.authorized
                    ) && (
                        <SettingsHeaderItemPopUp scale={30} popUpKey="shopSettings">
                            {allowed.updateShop.authorized && <UpdateShopForm shop={shop} />}
                            {allowed.connectToLedgerAccount.authorized && <>
                                <p>
                                    Konto: {shop.ledgerAccount
                                        ? (shop.ledgerAccount.name ?? `Konto ${shop.ledgerAccount.id}`)
                                        : 'ingen. Kjøp fungerer ikke før butikken er knyttet til en konto.'}
                                </p>
                                <ConnectShopToLedgerForm shop={shop} ledgerAccounts={ledgerAccounts} />
                            </>}
                            <ShopVisibilityAdmin shop={shop} />
                        </SettingsHeaderItemPopUp>
                    )}
                </div>
            }
        >
            {shop.description && <p className="mt-0 mb-6 max-w-[70ch] text-m text-base-content/80">{shop.description}</p>}
            <ShopUI
                shop={shop}
                userId={userId}
                allowed={allowedToJsObject({
                    purchase: allowed.purchase,
                    updateProduct: allowed.updateProduct,
                })}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
