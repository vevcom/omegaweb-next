import { CreatePromoSubmitter } from './PromoSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import { promoOperations } from '@/services/promo/operations'
import { licenseOperations } from '@/services/licenses/operations'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import SimpleTable from '@/components/Table/SimpleTable'
import Image from '@/components/Image/Image'
import DateDisplay from '@/components/Date/Date'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('promo', session)
        const [promos, licenses] = await Promise.all([promoOperations.readAll({}), licenseOperations.readAll({})])
        return { promos, licenses }
    },
    metadata: () => ({ title: 'Administrer promo' }),
    render: ({ data: { promos, licenses } }) => {
        const now = new Date()

        return (
            <PageWrapper headerItem={
                <Form.Allowed submitter={CreatePromoSubmitter}>
                    <AddHeaderItemPopUp popUpKey="CreatePromo">
                        <Form.Form
                            submitter={CreatePromoSubmitter}
                            title="Opprett ny promo"
                            submitText="Opprett promo"
                            closePopUpOnSuccess="CreatePromo"
                            refreshOnSuccess
                            defaultValues={{ imageLicenseId: null }}
                            props={{ licenses }}
                        />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
            }>
                <p>
                    Promoen vises som en stripe under forsidebildet, bare mellom fra- og til-datoen.
                    Er flere promoer aktive samtidig, vises den som ble opprettet sist.
                </p>
                <SimpleTable
                    header={['Bilde', 'Tittel', 'Periode', 'Status']}
                    body={promos.map(promo => [
                        <Image key={promo.id} width={100} image={promo.image} hideCredit hideCopyRight />,
                        promo.title,
                        <>
                            <DateDisplay date={promo.startDate} includeTime={false} />
                            {' – '}
                            <DateDisplay date={promo.endDate} includeTime={false} />
                        </>,
                        promo.startDate <= now && promo.endDate >= now ? 'Aktiv' : 'Inaktiv',
                    ])}
                    links={promos.map(promo => appHref(`/admin/promo/${promo.id}`))}
                />
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
