'use client'
import useAction from '@/hooks/capabilities/useAction'
import { groupClientCapabilities } from '@/capabilities/groups/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import type { ErrorCode } from '@/services/error'
import type { ExpandedGroupsOfAllTypes } from '@/services/groups/types'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'
import type { ActionReturn } from '@/services/actionTypes'

type ClientDataResult<Key extends string, Data> =
    | { status: 'loading' }
    | { status: 'error', errorCode: ErrorCode }
    | ({ status: 'success' } & Record<Key, Data>)

type ClientDataContext = {
    groups: ClientDataResult<'groups', ExpandedGroupsOfAllTypes> | null,
    groupTypes: GroupType[],
    loadGroups: (read: () => Promise<ActionReturn<ExpandedGroupsOfAllTypes>>) => Promise<void>,
}

const ClientDataContext = createContext<ClientDataContext | null>(null)

type PropTypes = {
    children: ReactNode,
    /** The group types the session may read, which the server decides with groupTypesReadBy. */
    groupTypes: GroupType[],
}

/** The groups, read from the browser when a component that names or picks groups first asks. */
export default function ClientDataProvider({ children, groupTypes }: PropTypes) {
    const [groups, setGroups] = useState<
        ClientDataResult<'groups', ExpandedGroupsOfAllTypes> | null
    >(null)

    const groupsInFlight = useRef(false)
    const loadGroups = useCallback(async (read: () => Promise<ActionReturn<ExpandedGroupsOfAllTypes>>) => {
        if (groupsInFlight.current) return
        groupsInFlight.current = true
        setGroups({ status: 'loading' })
        const res = await read()
        setGroups(
            res.success
                ? { status: 'success', groups: res.data }
                : { status: 'error', errorCode: res.errorCode }
        )
        groupsInFlight.current = false
    }, [])

    return (
        <ClientDataContext.Provider value={{
            groups,
            groupTypes,
            loadGroups,
        }}>
            {children}
        </ClientDataContext.Provider>
    )
}

function useClientData(): ClientDataContext {
    const context = useContext(ClientDataContext)
    if (!context) throw new Error('ClientData hooks must be used within a ClientDataProvider')
    return context
}

export function useGroups(): ClientDataResult<'groups', ExpandedGroupsOfAllTypes> {
    const { groups, groupTypes, loadGroups } = useClientData()
    const { authorized, run } = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(groupClientCapabilities, 'readExpandedOfAllTypes'),
        { authorizerData: { groupTypes } },
    ))
    // The session here may lag the server's, which chose the types, as a user's just after they gain a
    // permission. The read waits until this session passes the authorizer.
    useEffect(() => {
        if (groups === null && authorized) void loadGroups(() => run({ params: { groupTypes } }))
    }, [groups, authorized, groupTypes, loadGroups, run])
    return groups ?? { status: 'loading' }
}
