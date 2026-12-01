import { CreatePromoField, CreatePromoSubmitter } from './promoSubmitters'
import { promoOperations } from '@/services/promo/operations'
import { licenseOperations } from '@/services/licenses/operations'
import { promoCapabilities } from '@/capabilities/promo/capabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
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
    capabilities: () => ({
        canCreatePromo: { capability: promoCapabilities.create },
    }),
    metadata: () => ({ title: 'Administrer promo' }),
    render: ({ data: { promos, licenses }, capabilities }) => {
        const now = new Date()

        return (
            <PageWrapper headerItem={capabilities.canCreatePromo.authorized &&
                <AddHeaderItemPopUp popUpKey="CreatePromo">
                    <CreatePromoSubmitter
                        title="Opprett ny promo"
                        submitText="Opprett promo"
                        closePopUpOnSuccess="CreatePromo"
                        refreshOnSuccess
                        defaultValues={{ imageLicenseId: null }}
                    >
                        <CreatePromoField kind="string" name="title" label="Tittel" />
                        <CreatePromoField kind="text" name="text" label="Tekst" />
                        <CreatePromoField kind="string" name="link" label="Lenke" />
                        <CreatePromoField kind="date" name="startDate" label="Fra" includeTime />
                        <CreatePromoField kind="date" name="endDate" label="Til" includeTime />
                        <CreatePromoField kind="file" name="imageFile" label="Bakgrunnsbilde" />
                        <CreatePromoField kind="string" name="imageAlt" label="Alternativ tekst for bilde" />
                        <CreatePromoField kind="string" name="imageCredit" label="Kreditert" />
                        <CreatePromoField
                            kind="select"
                            name="imageLicenseId"
                            label="Lisens"
                            options={licenseOptions(licenses)}
                        />
                    </CreatePromoSubmitter>
                </AddHeaderItemPopUp>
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
