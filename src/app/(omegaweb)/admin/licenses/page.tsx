import {
    CreateLicenseField,
    CreateLicenseSubmitter,
    DestroyLicenseSubmitter,
    UpdateLicenseField,
    UpdateLicenseSubmitter,
} from './licenseSubmitters'
import { SettingsHeaderItemPopUp } from '@/app/_components/HeaderItems/HeaderItemPopUp'
import { licenseOperations } from '@/services/licenses/operations'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { hrefOf } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('licenses', session)
        return licenseOperations.readAll({})
    },
    metadata: () => ({ title: 'Lisenser' }),
    render: ({ data: licenses }) => (
        <div className="p-[1em]">
            <h1>Lisenser</h1>
            <p>Lisenser brukes for bilder</p>
            <table className="ohma-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Navn</th>
                        <th>Lenke</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    {licenses.map((license) => (
                        <tr key={license.id}>
                            <td>{license.id}</td>
                            <td>{license.name}</td>
                            <td>
                                <SiteLink href={hrefOf(license.link)}>
                                    Til lisens
                                </SiteLink>
                            </td>
                            <td>
                                <SettingsHeaderItemPopUp popUpKey={`LicenseSettings ${license.id}`}>
                                    <UpdateLicenseSubmitter
                                        params={{ id: license.id }}
                                        defaultValues={{ name: license.name, link: license.link }}
                                        title="Endre lisens"
                                        submitText="Endre"
                                    >
                                        <UpdateLicenseField kind="string" name="name" label="Navn" />
                                        <UpdateLicenseField kind="string" name="link" label="Lenke" />
                                    </UpdateLicenseSubmitter>

                                    <DestroyLicenseSubmitter
                                        params={{ id: license.id }}
                                        submitText="Slett"
                                        submitColor="error"
                                        refreshOnSuccess
                                    />
                                </SettingsHeaderItemPopUp>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <CreateLicenseSubmitter title="Lag ny lisens" submitText="Lag" refreshOnSuccess>
                <CreateLicenseField kind="string" name="name" label="Navn" />
                <CreateLicenseField kind="string" name="link" label="Lenke" />
            </CreateLicenseSubmitter>
        </div>
    ),
})

export default page
export { generateMetadata }
