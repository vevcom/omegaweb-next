import FlairTable from './FlairTable'
import {
    CreateFlairAllowed,
    CreateFlairField,
    CreateFlairSubmitter,
    UpdateFlairImageAllowed,
    UpdateFlairImageField,
    UpdateFlairImageSubmitter,
} from './flairSubmitters'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { flairOperations } from '@/services/flairs/operations'
import { licenseOperations } from '@/services/licenses/operations'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import Flair from '@/components/Flair/Flair'
import PopUp from '@/components/PopUp/PopUp'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { appHref } from '@/lib/sites/href'
import type { FlairRow } from './FlairTable'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('flairs', session)
        const [flairs, licenses] = await Promise.all([flairOperations.readAll({}), licenseOperations.readAll({})])
        return { flairs, licenses }
    },
    metadata: () => ({ title: 'Administrer flairs' }),
    render: ({ data: { flairs, licenses } }) => {
        const rows: FlairRow[] = [...flairs].sort((one, two) => one.rank - two.rank).map(flair => ({
            id: flair.id,
            image: <>
                <Flair flair={flair} width={100} />
                <UpdateFlairImageAllowed>
                    <PopUp
                        popUpKey={`EditFlairImage${flair.id}`}
                        showButtonContent="Endre bilde"
                        showButtonClass={buttonClassName({
                            color: 'neutral',
                            size: 's',
                            className: 'block mt-[0.5em]! whitespace-nowrap max-mobile:whitespace-normal',
                        })}
                    >
                        <UpdateFlairImageSubmitter
                            params={{ flairId: flair.id }}
                            title={`Endre bilde for ${flair.name}`}
                            submitText="Last opp"
                            refreshOnSuccess
                            closePopUpOnSuccess={`EditFlairImage${flair.id}`}
                            defaultValues={{ imageLicenseId: null }}
                        >
                            <UpdateFlairImageField kind="string" name="imageName" label="Navn" />
                            <UpdateFlairImageField kind="string" name="imageAlt" label="Alternativ tekst" />
                            <UpdateFlairImageField kind="string" name="imageCredit" label="Kreditert" />
                            <UpdateFlairImageField
                                kind="select"
                                name="imageLicenseId"
                                label="Lisens"
                                options={licenseOptions(licenses)}
                            />
                            <UpdateFlairImageField kind="file" name="imageFile" label="Fil" />
                        </UpdateFlairImageSubmitter>
                    </PopUp>
                </UpdateFlairImageAllowed>
            </>,
            name: flair.name,
            colorStyle: { backgroundColor: `rgb(${flair.colorR}, ${flair.colorG}, ${flair.colorB})` },
            editHref: appHref(`/admin/flairs/${flair.id}`),
        }))

        return (
            <PageWrapper headerItem={
                <CreateFlairAllowed>
                    <AddHeaderItemPopUp popUpKey="CreateFlair">
                        <CreateFlairSubmitter
                            title="Opprett ny flair"
                            submitText="Opprett flair"
                            closePopUpOnSuccess="CreateFlair"
                            refreshOnSuccess
                            defaultValues={{ imageLicenseId: null }}
                        >
                            <CreateFlairField kind="string" name="name" label="Navn" />
                            <CreateFlairField kind="colour" name="color" label="Farge" />
                            <CreateFlairField kind="file" name="imageFile" label="Bilde" />
                            <CreateFlairField kind="string" name="imageAlt" label="Alternativ tekst for bilde" />
                            <CreateFlairField kind="string" name="imageCredit" label="Kreditert" />
                            <CreateFlairField
                                kind="select"
                                name="imageLicenseId"
                                label="Lisens"
                                options={licenseOptions(licenses)}
                            />
                        </CreateFlairSubmitter>
                    </AddHeaderItemPopUp>
                </CreateFlairAllowed>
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
