import { DestroyOidcRoleSubmitter, UpdateOidcRoleSubmitter } from './OidcRoleSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import OidcRoleGroups from '@/components/OidcRoles/OidcRoleGroups'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { oidcRoleClientCapabilities } from '@/capabilities/auth/oidc/roles/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { oidcRoleOperations } from '@/services/auth/oidc/roles/operations'

type PropTypes = {
    role: Awaited<ReturnType<typeof oidcRoleOperations.readAll>>[number],
}

export default function OidcRoleSettings({ role }: PropTypes) {
    const params = { roleId: role.id }

    return (
        <SettingsHeaderItemPopUp popUpKey={`OidcRoleSettings ${role.id}`} ariaLabel={`Innstillinger for ${role.name}`}>
            <Form.Form
                submitter={Submitter.bind(UpdateOidcRoleSubmitter, { params })}
                defaultValues={{ description: role.description }}
                title={`Endre ${role.name}`}
                submitText="Lagre"
                className="min-w-[50vw]"
                refreshOnSuccess
            />
            <OidcRoleGroups role={role} capabilities={ClientCapabilities.under(oidcRoleClientCapabilities, 'groups')} />
            <Form.Form
                submitter={Submitter.bind(DestroyOidcRoleSubmitter, { params })}
                submitText="Fjern rollen"
                submitColor="error"
                confirmation={
                    `Er du sikker på at du vil fjerne ${role.name}? Da mister alle den, `
                    + 'og ingen tjeneste får vite om den lenger.'
                }
                refreshOnSuccess
            />
        </SettingsHeaderItemPopUp>
    )
}
