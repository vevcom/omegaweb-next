import { UpdateCabinProductForm } from './UpdateCabinProductForm'
import { CreateCabinProductSubmitter } from './CabinProductSubmitters'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/app/_components/HeaderItems/HeaderItemPopUp'
import { cabinProductServerCapabilities } from '@/capabilities/cabin/product/serverCapabilities'
import PageWrapper from '@/app/_components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'
import SimpleTable from '@/app/_components/Table/SimpleTable'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('cabin-product', session)
        return cabinProductServerCapabilities.readMany({})
    },
    metadata: () => ({ title: 'Heutteprodukter' }),
    render: ({ data: products }) => (
        <PageWrapper
            createItem={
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
                links={products.map(product => appHref(`/admin/cabin-product/${product.id}`))}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
