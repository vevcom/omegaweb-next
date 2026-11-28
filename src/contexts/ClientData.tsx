'use client'
import { readExpandedGroupsOfAllTypesAction } from '@/services/groups/actions'
import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import type { ErrorCode } from '@/services/error'
import type { ExpandedGroupsOfAllTypes } from '@/services/groups/types'
import type { ReactNode } from 'react'

type ClientDataResult<Key extends string, Data> =
    | { status: 'loading' }
    | { status: 'error', errorCode: ErrorCode }
    | ({ status: 'success' } & Record<Key, Data>)

type ClientDataContext = {
    groups: ClientDataResult<'groups', ExpandedGroupsOfAllTypes> | null,
    loadGroups: () => Promise<void>,
}

const ClientDataContext = createContext<ClientDataContext | null>(null)

type PropTypes = {
    children: ReactNode,
}

/** The groups, read from the browser when a component that names or picks groups first asks. */
export default function ClientDataProvider({ children }: PropTypes) {
    const [groups, setGroups] = useState<
        ClientDataResult<'groups', ExpandedGroupsOfAllTypes> | null
    >(null)

    const groupsInFlight = useRef(false)
    const loadGroups = useCallback(async () => {
        if (groupsInFlight.current) return
        groupsInFlight.current = true
        setGroups({ status: 'loading' })
        const res = await readExpandedGroupsOfAllTypesAction()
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
    const { groups, loadGroups } = useClientData()
    useEffect(() => {
        if (groups === null) void loadGroups()
    }, [groups, loadGroups])
    return groups ?? { status: 'loading' }
}
