import { CreateLicenseSubmitter, DestroyLicenseSubmitter, UpdateLicenseSubmitter } from './LicenseSubmitters'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SettingsHeaderItemPopUp } from '@/app/_components/HeaderItems/HeaderItemPopUp'
import { licenseServerCapabilities } from '@/capabilities/licenses/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { hrefOf } from '@/lib/sites/href'
import EmptyRow from '@/components/Table/EmptyRow'
import Table from '@/components/Table/Table'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.licenses,
    operation: async ({ session }) => {
        await authorizeAdminPage('licenses', session)
        return licenseServerCapabilities.readAll({})
    },
    metadata: () => ({ title: 'Lisenser' }),
    render: ({ data: licenses }) => (
        <PageWrapper>
            <p>Lisenser brukes for bilder</p>
            <Table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Navn</th>
                        <th>Lenke</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    {licenses.length === 0 && <EmptyRow columns={4}>Ingen lisenser ennå.</EmptyRow>}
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
                                <SettingsHeaderItemPopUp
                                    popUpKey={`LicenseSettings ${license.id}`}
                                    ariaLabel={`Innstillinger for ${license.name}`}
                                >
                                    <Form.Form
                                        submitter={Submitter.bind(UpdateLicenseSubmitter, { params: { id: license.id } })}
                                        defaultValues={{ name: license.name, link: license.link }}
                                        title="Endre lisens"
                                        closePopUpOnSuccess={`LicenseSettings ${license.id}`}
                                        submitText="Endre"
                                        refreshOnSuccess
                                    />

                                    <Form.Form
                                        submitter={Submitter.bind(DestroyLicenseSubmitter, { params: { id: license.id } })}
                                        submitText="Slett"
                                        submitColor="error"
                                        refreshOnSuccess
                                        confirmation={
                                            `Er du sikker på at du vil slette lisensen «${license.name}»? `
                                            + 'Den kan da ikke lenger velges for bilder.'
                                        }
                                    />
                                </SettingsHeaderItemPopUp>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </Table>

            <Form.Form submitter={CreateLicenseSubmitter} title="Lag ny lisens" submitText="Lag" refreshOnSuccess />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
