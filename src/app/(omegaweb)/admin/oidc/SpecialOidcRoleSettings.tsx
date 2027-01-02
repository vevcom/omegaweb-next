import { specialOidcRoleAdministration } from './specialOidcRoleAdministration'
import { Form } from '@/components/Form/Form'
import OidcRoleGroups from '@/components/OidcRoles/OidcRoleGroups'
import {
    ConnectGroupToOidcRoleSubmitter,
    DisconnectGroupFromOidcRoleSubmitter,
} from '@/components/OidcRoles/OidcRoleGroupsSubmitters'
import { Submitter } from '@/components/Submitter/Submitter'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { permissionConfig } from '@/services/permissions/constants'
import type { oidcRoleOperations } from '@/services/auth/oidc/roles/operations'

type PropTypes = {
    role: Awaited<ReturnType<typeof oidcRoleOperations.readSpecial>>[number],
}

/** The pop-up where the role's groups are chosen, and for whoever may not choose them, who does. */
export default function SpecialOidcRoleSettings({ role }: PropTypes) {
    const { groups } = specialOidcRoleAdministration[role.special]

    return (
        <Form.Allowed
            anyOf={[
                Submitter.setCapability(ConnectGroupToOidcRoleSubmitter, ClientCapabilities.under(groups, 'connectGroup')),
                Submitter.setCapability(
                    DisconnectGroupFromOidcRoleSubmitter,
                    ClientCapabilities.under(groups, 'disconnectGroup'),
                ),
            ]}
            fallback={`Gruppene velges av dem med tilgangen «${permissionConfig[role.administersBy].name}»`}
        >
            <SettingsHeaderItemPopUp
                popUpKey={`OidcRoleSettings ${role.id}`}
                ariaLabel={`Innstillinger for ${role.name}`}
            >
                <div className="min-w-[50vw]">
                    <h2>{role.name}</h2>
                    <p>
                        {role.description}. Alle med tilgangen «{permissionConfig[role.alwaysHas].name}» har rollen, også
                        uten å være med i en av gruppene.
                    </p>
                    <OidcRoleGroups role={role} capabilities={groups} />
                </div>
            </SettingsHeaderItemPopUp>
        </Form.Allowed>
    )
}
