import { specialOidcRoleAdministration } from './specialOidcRoleAdministration'
import OidcRoleGroups from '@/components/OidcRoles/OidcRoleGroups'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { permissionConfig } from '@/services/permissions/constants'
import type { oidcRoleOperations } from '@/services/auth/oidc/roles/operations'

type PropTypes = {
    role: Awaited<ReturnType<typeof oidcRoleOperations.readSpecial>>[number],
}

export default function SpecialOidcRoleSettings({ role }: PropTypes) {
    return (
        <SettingsHeaderItemPopUp popUpKey={`OidcRoleSettings ${role.id}`} ariaLabel={`Innstillinger for ${role.name}`}>
            <div className="min-w-[50vw]">
                <h2>{role.name}</h2>
                <p>
                    {role.description}. Alle med tilgangen «{permissionConfig[role.alwaysHas].name}» har rollen, også
                    uten å være med i en av gruppene.
                </p>
                <OidcRoleGroups role={role} capabilities={specialOidcRoleAdministration[role.special].groups} />
            </div>
        </SettingsHeaderItemPopUp>
    )
}
