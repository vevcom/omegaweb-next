import ProductForm from '@/app/(omegaweb)/shop/products/ProductForm'
import CmsImage from '@/cms/CmsImage/CmsImage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { displayAmount } from '@/lib/currency/convert'
import { productServerCapabilities } from '@/capabilities/shop/product/serverCapabilities'
import { productClientCapabilities } from '@/capabilities/shop/product/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import EmptyRow from '@/components/Table/EmptyRow'
import Table from '@/components/Table/Table'
import type { PageOperationArgs } from '@/app/ServerPage'

/** One product of the catalogue: what it is, and the shops that sell it. */
const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ productId: string }>) =>
        productServerCapabilities.read({ params: { productId: Number(params.productId) } }),
    metadata: (product) => ({ title: product.name }),
    render: ({ data: product }) => (
        <PageWrapper>
            <div className="mb-6 flex flex-wrap items-start gap-6">
                <div className="w-full max-w-[320px] aspect-square overflow-hidden rounded-round bg-base-300">
                    <CmsImage
                        cmsImage={product.image}
                        width={400}
                        alt={product.name}
                        capability={ClientCapabilities.bind(
                            ClientCapabilities.under(productClientCapabilities, 'updateCmsImage'),
                            {
                                implementationParams: { productId: product.id },
                                authorizerData: { ...catalogueAuthorizerData(product), ...noImagePicked },
                            },
                        )}
                        className="
                            block! size-full
                            [&_div]:size-full
                            [&_img]:size-full [&_img]:object-cover
                        "
                    />
                </div>
                <div className="min-w-[260px] flex-1">
                    {product.description && <p className="mt-0 text-m text-base-content/80">{product.description}</p>}
                    <ProductForm product={product} />
                </div>
            </div>

            <Table>
                <thead>
                    <tr>
                        <th>Butikk</th>
                        <th>Aktiv</th>
                        <th>Pris</th>
                    </tr>
                </thead>
                <tbody>
                    {product.ShopProduct.length === 0 && <EmptyRow columns={3}>Ingen butikker selger produktet.</EmptyRow>}
                    {product.ShopProduct.map(shopProduct => <tr key={shopProduct.shopId}>
                        <td><SiteLink href={appHref(`/shop/${shopProduct.shopId}`)}>{shopProduct.shop.name}</SiteLink></td>
                        <td>{shopProduct.active ? 'AKTIV' : 'INAKTIV'}</td>
                        <td>{displayAmount(shopProduct.price, false)}</td>
                    </tr>)}
                </tbody>
            </Table>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

/** The catalogue's page is about no one shop, so every shop selling the product sells it elsewhere. */
function catalogueAuthorizerData(product: { ShopProduct: unknown[] }) {
    return { visibility: null, soldElsewhere: product.ShopProduct.length > 0 }
}
