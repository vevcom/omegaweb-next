import { ConnectableGroups } from './ConnectGroupToOidcRole'
import { groupInWords } from './groupInWords'
import OidcRoleSettings from './OidcRoleSettings'
import { CreateOidcRoleSubmitter } from './OidcRoleSubmitters'
import OidcServiceSettings from './OidcServiceSettings'
import { CreateOidcServiceSubmitter } from './OidcServiceSubmitters'
import { Form } from '@/components/Form/Form'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import SimpleTable from '@/components/Table/SimpleTable'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { oidcRoleServerCapabilities } from '@/capabilities/auth/oidc/roles/serverCapabilities'
import { oidcServiceServerCapabilities } from '@/capabilities/auth/oidc/services/serverCapabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { oidcIssuer } from '@/services/auth/oidc/constants'
import type { oidcServiceOperations } from '@/services/auth/oidc/services/operations'

const createRolePopUpKey = 'CreateOidcRole'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.oidc,
    operation: async ({ session }) => {
        await authorizeAdminPage('oidc', session)
        const [services, specialServices, roles, groups] = await Promise.all([
            oidcServiceServerCapabilities.readAll({}),
            oidcServiceServerCapabilities.readSpecial({}),
            oidcRoleServerCapabilities.readAll({}),
            oidcRoleServerCapabilities.groups.readGroups({}),
        ])
        return { services, specialServices, roles, groups }
    },
    metadata: () => ({ title: 'Innlogging til andre tjenester' }),
    render: ({ data: { services, specialServices, roles, groups } }) => (
        <PageWrapper headerItem={
            <div className="flex items-center gap-2">
                <Form.Allowed submitter={CreateOidcServiceSubmitter}>
                    <AddHeaderItemPopUp popUpKey="CreateOidcService" label="Ny tjeneste">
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
                <Form.Allowed submitter={CreateOidcRoleSubmitter}>
                    <AddHeaderItemPopUp popUpKey={createRolePopUpKey} label="Ny rolle">
                        <Form.Form
                            submitter={CreateOidcRoleSubmitter}
                            title="Lag en rolle"
                            submitText="Lag rollen"
                            className="min-w-[50vw]"
                            closePopUpOnSuccess={createRolePopUpKey}
                            refreshOnSuccess
                        />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
            </div>
        }>
            <p>
                På disse tjenestene logger folk inn med brukeren de har her. En tjeneste finner innloggingen på
                adressen <code>{oidcIssuer()}</code>, som i OpenID Connect heter «issuer».
            </p>

            <h2 className="mt-6">Tjenester lagt til her</h2>
            {services.length === 0 ? <p>Ingen tjenester er lagt til.</p> : (
                <SimpleTable
                    header={['Navn', 'Klient-ID', 'Adresser', 'Får vite', 'Roller', 'Hemmelighet', '']}
                    body={services.map(service => [
                        service.name,
                        service.clientId,
                        <Lines key="addresses" lines={service.redirectUris} />,
                        service.scopes.join(', '),
                        rolesRead(service),
                        service.hasSecret ? 'Ja' : 'Nei',
                        <OidcServiceSettings key="settings" service={service} roles={roles} />,
                    ])}
                />
            )}

            <h2 className="mt-6">Roller</h2>
            <p>En rolle sier hva noen får gjøre i en tjeneste. Den gis til grupper, og alle aktive medlemmer har den.</p>
            {roles.length === 0 ? <p>Ingen roller er laget.</p> : <ConnectableGroups groups={groups}>
                <SimpleTable
                    header={['Navn', 'Hva den gir', 'Grupper', '']}
                    body={roles.map(role => [
                        role.name,
                        role.description,
                        role.groups.length === 0 ? 'Ingen' : role.groups.map(groupInWords).join(', '),
                        <OidcRoleSettings key="settings" role={role} />,
                    ])}
                />
            </ConnectableGroups>}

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

type Service = Awaited<ReturnType<typeof oidcServiceOperations.readAll>>[number]

/** The roles in words, with what is missing where the service has roles or the scope and not the other. */
function rolesRead({ roles, scopes }: Pick<Service, 'roles' | 'scopes'>): string {
    const mayBeTold = scopes.includes('roles')
    if (roles.length === 0) return mayBeTold ? 'Ingen er valgt' : 'Ingen'
    const names = roles.map(({ name }) => name).join(', ')
    return mayBeTold ? names : `${names} (får dem ikke, for «roles» er ikke krysset av)`
}

function Lines({ lines }: { lines: readonly string[] }) {
    return <ul className="m-0 p-0 list-none">{lines.map(line => <li key={line}>{line}</li>)}</ul>
}
