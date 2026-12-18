import ShopUI from './ShopUI'
import UpdateShopForm from './UpdateShopForm'
import ConnectShopToLedgerForm from './ConnectShopToLedgerForm'
import ShopVisibilityAdmin from './ShopVisibilityAdmin'
import FindProductForm from './FindProductForm'
import { EditProductForShopForm } from './EditProductForShopForm'
import { administersShop } from './administersShop'
import { CreateShopProductSubmitter, UpdateShopSubmitter } from '@/app/(omegaweb)/shop/ShopSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { AddHeaderItemPopUp, SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage, withFallback } from '@/app/ServerPage'
import { allowedToJsObject } from '@/auth/authorizer/capabilities'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { shopOperations } from '@/services/shop/shop/operations'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'
import { purchaseCapabilities } from '@/capabilities/shop/purchase/capabilities'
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
            purchase: {
                capability: purchaseCapabilities.create,
                authorizerData: session.user ? { userId: session.user.id, visibility: data.shop.visibility } : null,
            },
            updateProduct: { capability: shopCapabilities.updateProduct, authorizerData },
        }
    },
    metadata: (data) => ({ title: data.shop.name }),
    render: ({ data: { shop, userId, unconnectedProducts, ledgerAccounts }, allowed }) => (
        <PageWrapper
            headerItem={
                <div className="flex items-center gap-[0.5rem]">
                    {/* Connecting a product and making one are one rule, the shop's admin level. */}
                    <Form.Allowed
                        submitter={Form.bind(CreateShopProductSubmitter, {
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
                        submitter={Form.bind(UpdateShopSubmitter, { authorizerData: { visibility: shop.visibility } })}
                    >
                        <SettingsHeaderItemPopUp scale={30} popUpKey="shopSettings">
                            <UpdateShopForm shop={shop} />
                            <ConnectShopToLedgerForm shop={shop} ledgerAccounts={ledgerAccounts} />
                            <ShopVisibilityAdmin shop={shop} />
                        </SettingsHeaderItemPopUp>
                    </Form.Allowed>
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
