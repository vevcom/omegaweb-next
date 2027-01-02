import { groupInWords } from './groupInWords'
import { ConnectGroupToOidcRole } from './ConnectGroupToOidcRole'
import {
    DestroyOidcRoleSubmitter,
    DisconnectGroupFromOidcRoleSubmitter,
    UpdateOidcRoleSubmitter,
} from './OidcRoleSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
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
            <h3>Grupper som har rollen</h3>
            {role.groups.length === 0 && <p>Ingen grupper har rollen.</p>}
            <ul className="m-0 p-0 list-none">
                {role.groups.map(group => (
                    <li key={group.id} className="flex items-center justify-between gap-4 py-1">
                        <span>{groupInWords(group)}</span>
                        <Form.Form
                            submitter={Submitter.bind(DisconnectGroupFromOidcRoleSubmitter, {
                                params: { ...params, groupId: group.id },
                            })}
                            props={{ roleName: role.name, groupName: groupInWords(group) }}
                            submitButton={false}
                            className="w-auto!"
                            refreshOnSuccess
                        />
                    </li>
                ))}
            </ul>
            <ConnectGroupToOidcRole role={role} />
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
