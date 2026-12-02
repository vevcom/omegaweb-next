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
import { shopAuth } from '@/services/shop/shop/auth'
import type { PageOperationArgs } from '@/app/ServerPage'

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
        purchase: session.user
            ? purchaseAuth.create.data({ userId: session.user.id, visibility: data.shop.visibility })
            : Require.user(),
        updateShop: shopAuth.update.data({ visibility: data.shop.visibility }),
        updateRegularLevel: shopAuth.updateRegularLevel.data({ visibility: data.shop.visibility }),
        updateAdminLevel: shopAuth.updateAdminLevel.data({ visibility: data.shop.visibility }),
        connectToLedgerAccount: shopAuth.connectToLedgerAccount.data({
            visibility: data.shop.visibility,
            accounts: data.ledgerAccounts.map(account => account.ownership),
        }),
        createProduct: shopAuth.createProduct.data({ visibility: data.shop.visibility }),
        addProduct: shopAuth.connectProduct.data({ visibility: data.shop.visibility }),
        updateProduct: shopAuth.updateProduct.data({ visibility: data.shop.visibility }),
    }),
    metadata: (data) => ({ title: data.shop.name }),
    render: ({ data: { shop, userId, unconnectedProducts, ledgerAccounts }, allowed }) => (
        <PageWrapper
            headerItem={
                <div className="flex items-center gap-[0.5rem]">
                    {(allowed.addProduct.authorized || allowed.createProduct.authorized) && (
                        <AddHeaderItemPopUp popUpKey="addProductToShop" label="Produkt">
                            {allowed.addProduct.authorized && (
                                <FindProductForm shopId={shop.id} products={unconnectedProducts} />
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
                                <ConnectShopToLedgerForm
                                    shopId={shop.id}
                                    currentLedgerAccountId={shop.ledgerAccountId}
                                    ledgerAccounts={ledgerAccounts}
                                />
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
