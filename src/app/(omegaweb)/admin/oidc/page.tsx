import OidcRoleSettings from './OidcRoleSettings'
import { CreateOidcRoleSubmitter } from './OidcRoleSubmitters'
import OidcServiceSettings from './OidcServiceSettings'
import { CreateOidcServiceSubmitter } from './OidcServiceSubmitters'
import { specialOidcRoleAdministration } from './specialOidcRoleAdministration'
import SpecialOidcRoleSettings from './SpecialOidcRoleSettings'
import { Form } from '@/components/Form/Form'
import { ConnectableGroups } from '@/components/OidcRoles/ConnectGroupToOidcRole'
import { groupInWords } from '@/components/OidcRoles/groupInWords'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import SimpleTable from '@/components/Table/SimpleTable'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { oidcRoleCapabilities } from '@/capabilities/auth/oidc/roles/capabilities'
import { oidcRoleServerCapabilities } from '@/capabilities/auth/oidc/roles/serverCapabilities'
import { oidcServiceCapabilities } from '@/capabilities/auth/oidc/services/capabilities'
import { oidcServiceServerCapabilities } from '@/capabilities/auth/oidc/services/serverCapabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { runCapability } from '@/auth/authorizer/capabilities'
import { oidcIssuer } from '@/services/auth/oidc/constants'
import { permissionConfig } from '@/services/permissions/constants'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { oidcRoleOperations } from '@/services/auth/oidc/roles/operations'
import type { oidcServiceOperations } from '@/services/auth/oidc/services/operations'

const createRolePopUpKey = 'CreateOidcRole'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.oidc,
    operation: async ({ session }) => {
        await authorizeAdminPage('oidc', session)
        const [services, dynamicRoles, specialRoles, groups] = await Promise.all([
            readServices(session),
            administersDynamicRoles(session) ? oidcRoleServerCapabilities.readAll({}) : [],
            readSpecialRoles(session),
            readGroups(session),
        ])
        return { services, dynamicRoles, specialRoles, groups }
    },
    metadata: () => ({ title: 'Innlogging til andre tjenester' }),
    render: ({ data: { services, dynamicRoles, specialRoles, groups }, session }) => (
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
            {services && <DynamicServices services={services.dynamic} roles={[...specialRoles, ...dynamicRoles]} />}

            <h2 className="mt-6">Roller</h2>
            <p>En rolle sier hva noen får gjøre i en tjeneste. Den gis til grupper, og alle aktive medlemmer har den.</p>
            <ConnectableGroups groups={groups}>
                <SimpleTable
                    header={['Navn', 'Hva den gir', 'Grupper', 'Har den alltid', '']}
                    body={[
                        ...specialRoles.map(role => [
                            ...inWords(role),
                            `Alle med tilgangen «${permissionConfig[role.alwaysHas].name}»`,
                            specialOidcRoleAdministration[role.special].isFor(session)
                                ? <SpecialOidcRoleSettings key="settings" role={role} />
                                : `Gruppene velges av dem med tilgangen «${permissionConfig[role.administersBy].name}»`,
                        ]),
                        ...dynamicRoles.map(role => [
                            ...inWords(role),
                            'Ingen',
                            <OidcRoleSettings key="settings" role={role} />,
                        ]),
                    ]}
                />
            </ConnectableGroups>

            {services && <SpecialServices services={services.special} />}
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

type Service = Awaited<ReturnType<typeof oidcServiceOperations.readAll>>[number]
type SpecialService = Awaited<ReturnType<typeof oidcServiceOperations.readSpecial>>[number]
type SpecialRole = Awaited<ReturnType<typeof oidcRoleOperations.readSpecial>>[number]

/** The services, and null for whoever is here for a special role alone. */
async function readServices(session: SessionMaybeUser) {
    if (!runCapability(session, { capability: oidcServiceCapabilities.readAll }).authorized) return null
    const [dynamic, special] = await Promise.all([
        oidcServiceServerCapabilities.readAll({}),
        oidcServiceServerCapabilities.readSpecial({}),
    ])
    return { dynamic, special }
}

/** Every special role for whoever may let a service read them, and else those the user administers. */
async function readSpecialRoles(session: SessionMaybeUser): Promise<SpecialRole[]> {
    if (administersDynamicRoles(session)) return oidcRoleServerCapabilities.readSpecial({})
    return Promise.all(administeredBy(session).map(({ read }) => read()))
}

/** The groups to give a role to, which are the same for every role. */
async function readGroups(session: SessionMaybeUser) {
    if (administersDynamicRoles(session)) return oidcRoleServerCapabilities.groups.readGroups({})
    return administeredBy(session).at(0)?.readGroups() ?? []
}

function administersDynamicRoles(session: SessionMaybeUser): boolean {
    return runCapability(session, { capability: oidcRoleCapabilities.readAll }).authorized
}

function administeredBy(session: SessionMaybeUser) {
    return Object.values(specialOidcRoleAdministration).filter(({ isFor }) => isFor(session))
}

function inWords({ name, description, groups }: Pick<SpecialRole, 'name' | 'description' | 'groups'>) {
    return [name, description, groups.length === 0 ? 'Ingen' : groups.map(groupInWords).join(', ')]
}

function DynamicServices({ services, roles }: { services: Service[], roles: { id: number, name: string }[] }) {
    return <>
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
    </>
}

function SpecialServices({ services }: { services: SpecialService[] }) {
    return <>
        <h2 className="mt-6">Våre egne tjenester</h2>
        <p>Disse er bestemt av koden og oppsettet, og kan ikke endres her.</p>
        <SimpleTable
            header={['Navn', 'Klient-ID', 'Adresser', 'Får vite']}
            body={services.map(({ name, clients, scopes }) => [
                name,
                <Lines key="clients" lines={clients.map(({ clientId }) => clientId)} />,
                <Lines key="addresses" lines={clients.map(({ callbackAddress }) => callbackAddress)} />,
                <Lines key="scopes" lines={scopes} />,
            ])}
        />
    </>
}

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
