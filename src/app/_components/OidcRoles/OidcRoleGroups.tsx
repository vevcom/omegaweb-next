import { groupInWords } from './groupInWords'
import { ConnectGroupToOidcRole } from './ConnectGroupToOidcRole'
import { DisconnectGroupFromOidcRoleSubmitter } from './OidcRoleGroupsSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { oidcRoleGroupsContract } from '@/services/auth/oidc/roles/subservice/contract'

/** Those of whoever owns the role: a special role's owner, or the dynamic roles. */
export type OidcRoleGroupsCapabilities =
    ClientCapabilities.Of<typeof oidcRoleGroupsContract, 'connectGroup' | 'disconnectGroup'>

type PropTypes = {
    role: { id: number, name: string, groups: { id: number, name: string, groupType: GroupType }[] },
    capabilities: OidcRoleGroupsCapabilities,
}

/** The groups that have the role, each with a cross that takes it from them, and the form that gives it to another. */
export default function OidcRoleGroups({ role, capabilities }: PropTypes) {
    const disconnectGroup = Submitter.setCapability(
        DisconnectGroupFromOidcRoleSubmitter,
        ClientCapabilities.under(capabilities, 'disconnectGroup'),
    )

    return <>
        <h3>Grupper som har rollen</h3>
        {role.groups.length === 0 && <p>Ingen grupper har rollen.</p>}
        <ul className="m-0 p-0 list-none">
            {role.groups.map(group => (
                <li key={group.id} className="flex items-center justify-between gap-4 py-1">
                    <span>{groupInWords(group)}</span>
                    <Form.Form
                        submitter={Submitter.bind(disconnectGroup, { params: { roleId: role.id, groupId: group.id } })}
                        props={{ roleName: role.name, groupName: groupInWords(group) }}
                        submitButton={false}
                        className="w-auto!"
                        refreshOnSuccess
                    />
                </li>
            ))}
        </ul>
        <ConnectGroupToOidcRole role={role} capabilities={capabilities} />
    </>
}
