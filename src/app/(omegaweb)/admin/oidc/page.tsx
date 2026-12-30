import OidcServiceSettings from './OidcServiceSettings'
import { CreateOidcServiceSubmitter } from './OidcServiceSubmitters'
import { Form } from '@/components/Form/Form'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import SimpleTable from '@/components/Table/SimpleTable'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { oidcServiceServerCapabilities } from '@/capabilities/auth/oidc/services/serverCapabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { oidcIssuer } from '@/services/auth/oidc/constants'

const popUpKey = 'CreateOidcService'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.oidc,
    operation: async ({ session }) => {
        await authorizeAdminPage('oidc', session)
        const [services, specialServices] = await Promise.all([
            oidcServiceServerCapabilities.readAll({}),
            oidcServiceServerCapabilities.readSpecial({}),
        ])
        return { services, specialServices }
    },
    metadata: () => ({ title: 'Innlogging til andre tjenester' }),
    render: ({ data: { services, specialServices } }) => (
        <PageWrapper headerItem={
            <Form.Allowed submitter={CreateOidcServiceSubmitter}>
                <AddHeaderItemPopUp popUpKey={popUpKey} label="Ny tjeneste">
                    <Form.Form
                        submitter={CreateOidcServiceSubmitter}
                        title="Legg til en tjeneste"
                        submitText="Legg til"
                        className="min-w-[50vw]"
                        defaultValues={{ scopes: ['openid'] }}
                        refreshOnSuccess
                    />
                </AddHeaderItemPopUp>
            </Form.Allowed>
        }>
            <p>
                På disse tjenestene logger folk inn med brukeren de har her. En tjeneste finner innloggingen på
                adressen <code>{oidcIssuer()}</code>, som i OpenID Connect heter «issuer».
            </p>

            <h2 className="mt-6">Tjenester lagt til her</h2>
            {services.length === 0 ? <p>Ingen tjenester er lagt til.</p> : (
                <SimpleTable
                    header={['Navn', 'Klient-ID', 'Adresser', 'Får vite', 'Hemmelighet', '']}
                    body={services.map(service => [
                        service.name,
                        service.clientId,
                        <Lines key="addresses" lines={service.redirectUris} />,
                        service.scopes.join(', '),
                        service.hasSecret ? 'Ja' : 'Nei',
                        <OidcServiceSettings key="settings" service={service} />,
                    ])}
                />
            )}

            <h2 className="mt-6">Våre egne tjenester</h2>
            <p>Disse er bestemt av koden og oppsettet, og kan ikke endres her.</p>
            <SimpleTable
                header={['Navn', 'Klient-ID', 'Adresser', 'Får vite']}
                body={specialServices.map(({ name, clients, scopes }) => [
                    name,
                    <Lines key="clients" lines={clients.map(({ clientId }) => clientId)} />,
                    <Lines key="addresses" lines={clients.map(({ callbackAddress }) => callbackAddress)} />,
                    <Lines key="scopes" lines={scopes} />,
                ])}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

function Lines({ lines }: { lines: readonly string[] }) {
    return <ul className="m-0 p-0 list-none">{lines.map(line => <li key={line}>{line}</li>)}</ul>
}
