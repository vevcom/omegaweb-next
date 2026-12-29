import ProductForm from './ProductForm'
import { CreateProductSubmitter } from './ProductSubmitters'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { sortObjectsByName } from '@/lib/sortObjects'
import { displayAmount } from '@/lib/currency/convert'
import { productServerCapabilities } from '@/capabilities/shop/product/serverCapabilities'
import { standardImageCollectionServerCapabilities } from '@/capabilities/images/standard/serverCapabilities'
import { shopRoutes } from '@/app/(omegaweb)/shop/routes'
import { serverPage, withFallback } from '@/app/ServerPage'
import Image from '@/components/Image/Image'
import SiteLink from '@/components/SiteLink/SiteLink'
import EmptyRow from '@/components/Table/EmptyRow'
import Table from '@/components/Table/Table'

/** The product catalogue across every shop. Which shops sell a product is on its own page. */
const { page, generateMetadata } = serverPage({
    route: shopRoutes.products,
    operation: async () => ({
        products: await productServerCapabilities.readMany({}),
        defaultImage: await withFallback(
            standardImageCollectionServerCapabilities.readStandardImage({ params: { standardImage: 'DEFAULT_IMAGE' } }),
            null,
        ),
    }),
    metadata: () => ({ title: 'Produkter' }),
    render: ({ data: { products, defaultImage } }) => (
        <PageWrapper
            headerItem={
                <Form.Allowed submitter={CreateProductSubmitter}>
                    <AddHeaderItemPopUp popUpKey="createProduct">
                        <ProductForm />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
            }
        >
            <Table>
                <thead>
                    <tr>
                        <th></th>
                        <th>Produkt</th>
                        <th>Beskrivelse</th>
                        <th>Strekkode</th>
                        <th>Foreslått pris</th>
                    </tr>
                </thead>
                <tbody>
                    {products.length === 0 && <EmptyRow columns={5}>Ingen produkter ennå.</EmptyRow>}
                    {sortObjectsByName(products).map(product => <tr key={product.id}>
                        <td className="w-14">
                            <div className="
                                size-12 overflow-hidden rounded-inner bg-base-300
                                [&_div]:size-full
                                [&_img]:size-full [&_img]:object-cover
                            ">
                                {product.image.image
                                    ? <Image image={product.image.image} width={60} alt={product.name} hideCredit />
                                    : defaultImage && (
                                        <Image image={defaultImage} width={60} alt={product.name} hideCredit />
                                    )}
                            </div>
                        </td>
                        <td>
                            <SiteLink
                                style={{ display: 'contents' }}
                                aria-label={`Gå til produktsiden for ${product.name}`}
                                to={shopRoutes.products.product(product)}
                                passHref
                            >
                                {product.name}
                            </SiteLink>
                        </td>
                        <td>{product.description}</td>
                        <td>{product.barcode ?? ''}</td>
                        <td>{product.suggestedPrice === null ? '' : displayAmount(product.suggestedPrice, false)}</td>
                    </tr>)}
                </tbody>
            </Table>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
