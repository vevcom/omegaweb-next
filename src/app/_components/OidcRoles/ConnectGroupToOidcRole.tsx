'use client'
import { groupInWords } from './groupInWords'
import { ConnectGroupToOidcRoleSubmitter } from './OidcRoleGroupsSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { createContext, useContext, useMemo } from 'react'
import type { OidcRoleGroupsCapabilities } from './OidcRoleGroups'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

type NamedGroup = { id: number, name: string, groupType: GroupType }

const ConnectableGroupsContext = createContext<NamedGroup[]>([])

/** The groups to choose from, once for the settings of every role inside it, so the page does not grow with both. */
export function ConnectableGroups({ groups, children }: { groups: NamedGroup[], children: ReactNode }) {
    return <ConnectableGroupsContext.Provider value={groups}>{children}</ConnectableGroupsContext.Provider>
}

/** The form that gives the role to one of the {@link ConnectableGroups} that does not have it. */
export function ConnectGroupToOidcRole({ role, capabilities }: {
    role: { id: number, groups: NamedGroup[] },
    capabilities: OidcRoleGroupsCapabilities,
}) {
    const groups = useContext(ConnectableGroupsContext)
    const options = useMemo(() => {
        const having = new Set(role.groups.map(group => group.id))
        return groups.filter(group => !having.has(group.id)).map(group => ({ value: group.id, label: groupInWords(group) }))
    }, [groups, role.groups])
    if (options.length === 0) return null

    return (
        <Form.Form
            submitter={Submitter.bind(Submitter.setCapability(
                ConnectGroupToOidcRoleSubmitter,
                ClientCapabilities.under(capabilities, 'connectGroup'),
            ), { params: { roleId: role.id } })}
            // The next group is picked anew once one is given the role.
            key={options.length}
            props={{ options }}
            defaultValues={{ groupId: null }}
            title="Gi rollen til en gruppe"
            submitText="Gi rollen"
            refreshOnSuccess
        />
    )
}
