import ProductForm from '@/app/(omegaweb)/shop/products/ProductForm'
import CmsImage from '@/cms/CmsImage/CmsImage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { displayAmount } from '@/lib/currency/convert'
import { productOperations } from '@/services/shop/product/operations'
import { ProductImageSubmitter } from '@/app/(omegaweb)/shop/products/productSubmitters'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

/** One product of the catalogue: what it is, and the shops that sell it. */
const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ productId: string }>) =>
        productOperations.read({ params: { productId: Number(params.productId) } }),
    capabilities: (product) => ({
        updateProduct: { capability: productCapabilities.update, authorizerData: catalogueRuleData(product) },
        editImage: {
            capability: productCapabilities.updateCmsImage,
            authorizerData: { ...catalogueRuleData(product), linkedImageCollection: null },
        },
    }),
    metadata: (product) => ({ title: product.name }),
    render: ({ data: product, allowed }) => (
        <PageWrapper>
            <div className="mb-6 flex flex-wrap items-start gap-6">
                <div className="w-full max-w-[320px] aspect-square overflow-hidden rounded-round bg-base-300">
                    <ProductImageSubmitter
                        implementationParams={{ productId: product.id }}
                        authorizerData={{ ...catalogueRuleData(product), linkedImageCollection: null }}
                    >
                        <CmsImage
                            cmsImage={product.image}
                            allowed={{ edit: allowed.editImage }}
                            width={400}
                            alt={product.name}
                            className="
                                block! size-full
                                [&_div]:size-full
                                [&_img]:size-full [&_img]:object-cover
                            "
                        />
                    </ProductImageSubmitter>
                </div>
                <div className="min-w-[260px] flex-1">
                    {product.description && <p className="mt-0 text-m text-base-content/80">{product.description}</p>}
                    {allowed.updateProduct.authorized && <ProductForm product={product} />}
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
                        <td><SiteLink href={appHref(`/shop/${shopProduct.shopId}`)}>{shopProduct.shop.name}</SiteLink></td>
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
function catalogueRuleData(product: { ShopProduct: unknown[] }) {
    return { visibility: null, soldElsewhere: product.ShopProduct.length > 0 }
}
