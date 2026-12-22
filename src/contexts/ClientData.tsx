'use client'
import useAction from '@/hooks/capabilities/useAction'
import { permissionClientCapabilities } from '@/capabilities/permissions/clientCapabilities'
import { standardImageCollectionClientCapabilities } from '@/capabilities/images/standard/clientCapabilities'
import { groupClientCapabilities } from '@/capabilities/groups/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import type { ErrorCode } from '@/services/error'
import type { ExpandedGroupsOfAllTypes } from '@/services/groups/types'
import type { ExpandedImage, ExpandedImageCollection } from '@/services/images/subservice/types'
import type { GroupType, Permission, StandardImage } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { ActionReturn } from '@/services/actionTypes'

export type ClientDataResult<Key extends string, Data> =
    | { status: 'loading' }
    | { status: 'error', errorCode: ErrorCode }
    | ({ status: 'success' } & Record<Key, Data>)

type ClientDataContext = {
    defaultPermissions: ClientDataResult<'defaultPermissions', Permission[]> | null,
    standardImages: ClientDataResult<'standardImages', Record<StandardImage, ExpandedImage>> | null,
    groups: ClientDataResult<'groups', ExpandedGroupsOfAllTypes> | null,
    specialCollections: ClientDataResult<'specialCollections', ExpandedImageCollection[]> | null,
    groupTypes: GroupType[],
    loadDefaultPermissions: (read: Read<Permission[]>) => Promise<void>,
    loadStandardImages: (read: Read<Record<StandardImage, ExpandedImage>>) => Promise<void>,
    loadGroups: (read: Read<ExpandedGroupsOfAllTypes>) => Promise<void>,
    loadSpecialCollections: (reads: ReadSpecialCollection[]) => Promise<void>,
}

type Read<Data> = () => Promise<ActionReturn<Data>>

type ReadSpecialCollection = Read<ExpandedImageCollection>

const ClientDataContext = createContext<ClientDataContext | null>(null)

type PropTypes = {
    children: ReactNode,
    session: SessionMaybeUser,
    /** The group types the session may read, which the server decides with groupTypesReadBy. */
    groupTypes: GroupType[],
    defaultPermissions?: Permission[],
    standardImages?: Record<StandardImage, ExpandedImage>,
    groups?: ExpandedGroupsOfAllTypes,
    specialCollections?: ExpandedImageCollection[],
}

/**
 * The single client-side cache for shared server data. Main Layout may seed
 * the cach from server-side data, but the cache will be updated on the client side as needed.
 */
export default function ClientDataProvider({
    children,
    session,
    groupTypes,
    ...initialData
}: PropTypes) {
    const [defaultPermissions, setDefaultPermissions] = useState<
        ClientDataResult<'defaultPermissions', Permission[]> | null
    >(
        initialData.defaultPermissions
            ? { status: 'success', defaultPermissions: initialData.defaultPermissions }
            : null
    )
    const [standardImages, setStandardImages] = useState<
        ClientDataResult<'standardImages', Record<StandardImage, ExpandedImage>> | null
    >(
        initialData.standardImages
            ? { status: 'success', standardImages: initialData.standardImages }
            : null
    )
    const [groups, setGroups] = useState<
        ClientDataResult<'groups', ExpandedGroupsOfAllTypes> | null
    >(
        initialData.groups
            ? { status: 'success', groups: initialData.groups }
            : null
    )
    const [specialCollections, setSpecialCollections] = useState<
        ClientDataResult<'specialCollections', ExpandedImageCollection[]> | null
    >(
        initialData.specialCollections
            ? { status: 'success', specialCollections: initialData.specialCollections }
            : null
    )

    const defaultPermissionsInFlight = useRef(false)
    const loadDefaultPermissions = useCallback(async (read: Read<Permission[]>) => {
        if (defaultPermissionsInFlight.current) return
        defaultPermissionsInFlight.current = true
        setDefaultPermissions({ status: 'loading' })
        const res = await read()
        setDefaultPermissions(
            res.success
                ? { status: 'success', defaultPermissions: res.data }
                : { status: 'error', errorCode: res.errorCode }
        )
        defaultPermissionsInFlight.current = false
    }, [])

    const standardImagesInFlight = useRef(false)
    const loadStandardImages = useCallback(async (read: Read<Record<StandardImage, ExpandedImage>>) => {
        if (standardImagesInFlight.current) return
        standardImagesInFlight.current = true
        setStandardImages({ status: 'loading' })
        const res = await read()
        setStandardImages(
            res.success
                ? { status: 'success', standardImages: res.data }
                : { status: 'error', errorCode: res.errorCode }
        )
        standardImagesInFlight.current = false
    }, [])

    const groupsInFlight = useRef(false)
    const loadGroups = useCallback(async (read: Read<ExpandedGroupsOfAllTypes>) => {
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

    const specialCollectionsInFlight = useRef(false)
    const loadSpecialCollections = useCallback(async (reads: ReadSpecialCollection[]) => {
        if (specialCollectionsInFlight.current) return
        specialCollectionsInFlight.current = true
        setSpecialCollections({ status: 'loading' })
        const results = await Promise.all(reads.map(read => read()))
        setSpecialCollections({
            status: 'success',
            specialCollections: results.flatMap(res => (res.success ? [res.data] : [])),
        })
        specialCollectionsInFlight.current = false
    }, [])

    // Special collections are read by what the session may look through - if the session changes (e.g. a
    // permission update reaches the client through a router.refresh()) the cache must be dropped so
    // it gets re-authorized and re-read, rather than keep serving access decisions from the first load.
    const [previousSession, setPreviousSession] = useState(session)
    if (previousSession !== session) {
        setPreviousSession(session)
        setSpecialCollections(null)
    }

    // A visitor's session is made from the default permissions, so they follow the layout's when a
    // router.refresh() brings new ones, as the group types the layout hands beside them do.
    const [seededDefaultPermissions, setSeededDefaultPermissions] = useState(initialData.defaultPermissions)
    if (seededDefaultPermissions !== initialData.defaultPermissions) {
        setSeededDefaultPermissions(initialData.defaultPermissions)
        if (initialData.defaultPermissions) {
            setDefaultPermissions({ status: 'success', defaultPermissions: initialData.defaultPermissions })
        }
    }

    return (
        <ClientDataContext.Provider value={{
            defaultPermissions,
            standardImages,
            groups,
            specialCollections,
            groupTypes,
            loadDefaultPermissions,
            loadStandardImages,
            loadGroups,
            loadSpecialCollections,
        }}>
            <ReadDefaultPermissions />
            {children}
        </ClientDataContext.Provider>
    )
}

function useClientData(): ClientDataContext {
    const context = useContext(ClientDataContext)
    if (!context) throw new Error('ClientData hooks must be used within a ClientDataProvider')
    return context
}

/** Read by useSession, so it starts no read: ReadDefaultPermissions in the provider does. */
export function useDefaultPermissions(): ClientDataResult<'defaultPermissions', Permission[]> {
    return useClientData().defaultPermissions ?? { status: 'loading' }
}

export function useStandardImages(): ClientDataResult<'standardImages', Record<StandardImage, ExpandedImage>> {
    const { standardImages, loadStandardImages } = useClientData()
    const { sessionLoading, run } = useAction(
        ClientCapabilities.under(standardImageCollectionClientCapabilities, 'readAllStandardImages')
    )
    useEffect(() => {
        if (standardImages === null && !sessionLoading) void loadStandardImages(() => run({}))
    }, [standardImages, sessionLoading, loadStandardImages, run])
    return standardImages ?? { status: 'loading' }
}

export function useGroups(): ClientDataResult<'groups', ExpandedGroupsOfAllTypes> {
    const { groups, groupTypes, loadGroups } = useClientData()
    const { authorized, run } = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(groupClientCapabilities, 'readExpandedOfAllTypes'),
        { authorizerData: { groupTypes } },
    ))
    // The session here may lag the server's, which chose the types: a visitor's until the default permissions are
    // read, a user's just after they gain a permission. The read waits until this session passes the authorizer.
    useEffect(() => {
        if (groups === null && authorized) void loadGroups(() => run({ params: { groupTypes } }))
    }, [groups, authorized, groupTypes, loadGroups, run])
    return groups ?? { status: 'loading' }
}

/**
 * The special collections the user may look through, and how they are loaded: with the reads of the
 * panels the user may see, which `useSpecialCollections` beside the panels decides for the session.
 */
export function useSpecialCollectionsCache() {
    const { specialCollections, loadSpecialCollections } = useClientData()
    return { specialCollections, loadSpecialCollections }
}

/**
 * Reads the default permissions the root layout could not give. It is rendered inside the provider, where
 * useSession reads the default permissions without starting a read, and the authorizer needs nothing of the session.
 */
function ReadDefaultPermissions() {
    const { defaultPermissions, loadDefaultPermissions } = useClientData()
    const { sessionLoading, run } = useAction(
        ClientCapabilities.under(permissionClientCapabilities, 'readDefaultPermissions')
    )
    useEffect(() => {
        if (defaultPermissions === null && !sessionLoading) void loadDefaultPermissions(() => run({}))
    }, [defaultPermissions, sessionLoading, loadDefaultPermissions, run])
    return null
}
