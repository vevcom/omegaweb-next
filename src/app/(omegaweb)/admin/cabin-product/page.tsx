import { UpdateCabinProductForm } from './UpdateCabinProductForm'
import { CreateCabinProductSubmitter } from './CabinProductSubmitters'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/app/_components/HeaderItems/HeaderItemPopUp'
import { cabinProductServerCapabilities } from '@/capabilities/cabin/product/serverCapabilities'
import PageWrapper from '@/app/_components/PageWrapper/PageWrapper'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import SimpleTable from '@/app/_components/Table/SimpleTable'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.cabinProducts,
    operation: async ({ session }) => {
        await authorizeAdminPage('cabin-product', session)
        return cabinProductServerCapabilities.readMany({})
    },
    metadata: () => ({ title: 'Heutteprodukter' }),
    render: ({ data: products }) => (
        <PageWrapper
            headerItem={
                <Form.Allowed submitter={CreateCabinProductSubmitter}>
                    <AddHeaderItemPopUp popUpKey="UpdateCabinProductForm">
                        <UpdateCabinProductForm />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
            }
        >
            <SimpleTable
                header={[
                    'Produkt',
                    'Type',
                    'Antall'
                ]}
                emptyText="Ingen produkter ennå."
                body={products.map(product => [
                    product.name,
                    product.type,
                    product.amount.toString()
                ])}
                links={products.map(product => adminRoutes.cabinProducts.product(product))}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
