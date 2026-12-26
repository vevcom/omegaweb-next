import FlairTable from './FlairTable'
import { CreateFlairSubmitter, UpdateFlairImageSubmitter } from './AdminFlairSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { flairServerCapabilities } from '@/capabilities/flairs/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import Flair from '@/components/Flair/Flair'
import PopUp from '@/components/PopUp/PopUp'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { appHref } from '@/lib/sites/href'
import type { FlairRow } from './FlairTable'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('flairs', session)
        const flairs = await flairServerCapabilities.readAll({})
        return { flairs }
    },
    metadata: () => ({ title: 'Administrer flairs' }),
    render: ({ data: { flairs } }) => {
        const rows: FlairRow[] = [...flairs].sort((one, two) => one.rank - two.rank).map(flair => ({
            id: flair.id,
            image: <>
                <Flair flair={flair} width={100} />
                <Form.Allowed submitter={UpdateFlairImageSubmitter}>
                    <PopUp
                        popUpKey={`EditFlairImage${flair.id}`}
                        showButtonContent="Endre bilde"
                        showButtonClass={buttonClassName({
                            color: 'neutral',
                            size: 's',
                            className: 'block mt-[0.5em]! whitespace-nowrap max-mobile:whitespace-normal',
                        })}
                    >
                        <Form.Form
                            submitter={Submitter.bind(UpdateFlairImageSubmitter, { params: { flairId: flair.id } })}
                            title={`Endre bilde for ${flair.name}`}
                            submitText="Last opp"
                            refreshOnSuccess
                            closePopUpOnSuccess={`EditFlairImage${flair.id}`}
                            defaultValues={{
                                imageName: flair.image.name,
                                imageAlt: flair.image.alt,
                                imageLicenseId: null,
                            }}
                        />
                    </PopUp>
                </Form.Allowed>
            </>,
            name: flair.name,
            colorStyle: { backgroundColor: `rgb(${flair.colorR}, ${flair.colorG}, ${flair.colorB})` },
            editHref: appHref(`/admin/flairs/${flair.id}`),
        }))

        return (
            <PageWrapper headerItem={
                <Form.Allowed submitter={CreateFlairSubmitter}>
                    <AddHeaderItemPopUp popUpKey="CreateFlair">
                        <Form.Form
                            submitter={CreateFlairSubmitter}
                            title="Opprett ny flair"
                            submitText="Opprett flair"
                            closePopUpOnSuccess="CreateFlair"
                            refreshOnSuccess
                            defaultValues={{ imageLicenseId: null }}
                        />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
            }>
                <p>
                    Flairen med lavest <strong>rangering</strong> er den som vises først på brukerens profil, og
                    den som bestemmer fargen på brukerprofilen. Dra i håndtaket for å endre rekkefølgen.
                </p>
                <FlairTable rows={rows} />
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
