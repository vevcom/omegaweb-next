import ProductForm from '@/app/(omegaweb)/shop/products/ProductForm'
import ProductImage from '@/app/(omegaweb)/shop/products/ProductImage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { displayAmount } from '@/lib/currency/convert'
import { productServerCapabilities } from '@/capabilities/shop/product/serverCapabilities'
import { shopRoutes } from '@/app/(omegaweb)/shop/routes'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'

/** One product of the catalogue: what it is, and the shops that sell it. */
const { page, generateMetadata } = serverPage({
    route: shopRoutes.products.product,
    operation: ({ params }) => productServerCapabilities.read({ params }),
    metadata: (product) => ({ title: product.name }),
    render: ({ data: product }) => (
        <PageWrapper>
            <div className="mb-6 flex flex-wrap items-start gap-6">
                <div className="w-full max-w-[320px] aspect-square overflow-hidden rounded-round bg-base-300">
                    <ProductImage product={product} authorizerData={catalogueAuthorizerData(product)} />
                </div>
                <div className="min-w-[260px] flex-1">
                    {product.description && <p className="mt-0 text-m text-base-content/80">{product.description}</p>}
                    <ProductForm product={product} />
                </div>
            </div>

            <table className="ohma-table">
                <thead>
                    <tr>
                        <th>Butikk</th>
                        <th>Aktiv</th>
                        <th>Pris</th>
                    </tr>
                </thead>
                <tbody>
                    {product.ShopProduct.map(shopProduct => <tr key={shopProduct.shopId}>
                        <td>
                            <SiteLink to={shopRoutes.shop({ id: shopProduct.shopId })}>{shopProduct.shop.name}</SiteLink>
                        </td>
                        <td>{shopProduct.active ? 'AKTIV' : 'INAKTIV'}</td>
                        <td>{displayAmount(shopProduct.price, false)}</td>
                    </tr>)}
                </tbody>
            </table>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

/** The catalogue's page is about no one shop, so every shop selling the product sells it elsewhere. */
function catalogueAuthorizerData(product: { ShopProduct: unknown[] }) {
    return { visibility: null, soldElsewhere: product.ShopProduct.length > 0 }
}
