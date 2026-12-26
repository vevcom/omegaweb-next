import { Paging } from '@/components/Paging/Paging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { PagingReader } from '@/contexts/paging/MakePaging'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const cursor = z.object({ id: z.number() })

const contract = defineContract('pagingTest', {
    readPage: {
        params: readPageInputSchemaObject(cursor, z.undefined()),
        authorizer: Require.nothing(),
    },
    readGroupPage: {
        params: readPageInputSchemaObject(cursor, z.object({ name: z.string() })),
        authorizer: Require.groupAdmin(),
    },
    readOne: {
        params: z.object({ id: z.number() }),
        authorizer: Require.nothing(),
    },
    readPageWithData: {
        params: readPageInputSchemaObject(cursor, z.undefined()),
        data: z.object({ name: z.string() }),
        authorizer: Require.nothing(),
    },
})

const rows = [{ id: 1, name: 'Vår' }]

const capabilities = defineCapabilities(contract, {
    readPage: makeAction(defineOperation(contract.readPage, { read: true, operation: () => rows })),
    readGroupPage: makeAction(defineOperation(contract.readGroupPage, {
        read: true,
        authorizerData: () => ({ groupId: 1 }),
        operation: () => rows,
    })),
    readOne: makeAction(defineOperation(contract.readOne, { read: true, operation: () => rows })),
    readPageWithData: makeAction(defineOperation(contract.readPageWithData, { read: false, operation: () => rows })),
})

const clientCapabilities = ClientCapabilities.from(capabilities)

// The rows are what the action gives, so the cursor is read from one.
const PagePaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(clientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})

const GroupPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(clientCapabilities, 'readGroupPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})

const BoundGroupPaging = PagingContext.bind(GroupPaging, { authorizerData: { groupId: 1 } })

// A paging whose mount is given its reader, as where it is mounted picks one.
const GivenPaging = PagingContext.fromReader<Row, { id: number }, { name: string }>({
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})

export function Taken() {
    const readGroupPage = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(clientCapabilities, 'readGroupPage'),
        { authorizerData: { groupId: 1 } },
    ))
    const reader: PagingReader<Row, { id: number }, { name: string }> = {
        sessionLoading: readGroupPage.sessionLoading,
        read: paging => readGroupPage.run({ params: { paging } }),
    }
    return <>
        <Paging.Provider
            paging={PagePaging}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={undefined}
        >
            {null}
        </Paging.Provider>
        <Paging.Provider
            paging={PagingContext.bind(GroupPaging, { authorizerData: { groupId: 1 } })}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
        >
            {null}
        </Paging.Provider>
        <Paging.Provider
            paging={GivenPaging}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
            reader={reader}
        >
            {null}
        </Paging.Provider>
    </>
}

type Row = (typeof rows)[number]

const readerOfOtherRows: PagingReader<{ id: string }, { id: number }, { name: string }> = {
    sessionLoading: false,
    read: () => Promise.resolve({ success: true, data: [{ id: '1' }] }),
}

const readerOfOtherDetails: PagingReader<Row, { id: number }, { name: number }> = {
    sessionLoading: false,
    read: paging => Promise.resolve({ success: true, data: rows.filter(row => row.id === paging.details.name) }),
}

export function Refused() {
    PagingContext.fromCapability({
        // @ts-expect-error A capability that reads no page.
        capability: ClientCapabilities.under(clientCapabilities, 'readOne'),
        getCursor: () => ({ id: 1 }),
    })
    PagingContext.fromCapability({
        // @ts-expect-error A capability that takes data besides the paging.
        capability: ClientCapabilities.under(clientCapabilities, 'readPageWithData'),
        getCursor: () => ({ id: 1 }),
    })
    PagingContext.fromCapability({
        // @ts-expect-error A plain capability, which ClientCapabilities did not make.
        capability: capabilities.readPage,
        getCursor: () => ({ id: 1 }),
    })
    PagingContext.fromCapability({
        capability: ClientCapabilities.under(clientCapabilities, 'readPage'),
        // @ts-expect-error A cursor the params do not take.
        getCursor: ({ lastElement }) => ({ name: lastElement.name }),
    })
    // @ts-expect-error Authorizer data of another shape.
    PagingContext.bind(GroupPaging, { authorizerData: { groupId: '1' } })
    // @ts-expect-error A paging whose authorizer needs no data.
    PagingContext.bind(PagePaging, { authorizerData: { groupId: 1 } })
    // @ts-expect-error A paging whose authorizer data is bound already.
    PagingContext.bind(BoundGroupPaging, { authorizerData: { groupId: 1 } })
    // @ts-expect-error A paging given its reader where it is mounted has nothing to bind.
    PagingContext.bind(GivenPaging, { authorizerData: { groupId: 1 } })
    return <>
        <Paging.Provider
            // @ts-expect-error Still to bind with PagingContext.bind: authorizerData.
            paging={GroupPaging}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
        >
            {null}
        </Paging.Provider>
        <Paging.Provider
            paging={PagingContext.bind(GroupPaging, { authorizerData: { groupId: 1 } })}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
            // @ts-expect-error The authorizer data is bound to the paging, and is no prop of its mount.
            authorizerData={{ groupId: 1 }}
        >
            {null}
        </Paging.Provider>
        <Paging.Provider
            paging={PagePaging}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={undefined}
            // @ts-expect-error Data for an authorizer that needs none.
            authorizerData={{ groupId: 1 }}
        >
            {null}
        </Paging.Provider>
        <Paging.Provider
            paging={PagingContext.bind(GroupPaging, { authorizerData: { groupId: 1 } })}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            // @ts-expect-error Details the params do not take.
            details={{ name: 1 }}
        >
            {null}
        </Paging.Provider>
        <Paging.Provider
            paging={PagePaging}
            // @ts-expect-error Rows of another shape than the action gives.
            serverRenderedData={[{ id: '1' }]}
            startPage={{ page: 1, pageSize: 20 }}
            details={undefined}
        >
            {null}
        </Paging.Provider>
        {/* @ts-expect-error A paging declared with no capability, mounted with no reader. */}
        <Paging.Provider
            paging={GivenPaging}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
        >
            {null}
        </Paging.Provider>
        <Paging.Provider
            paging={GivenPaging}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
            // @ts-expect-error A reader that gives rows of another shape.
            reader={readerOfOtherRows}
        >
            {null}
        </Paging.Provider>
        <Paging.Provider
            paging={GivenPaging}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
            // @ts-expect-error A reader that reads pages of other details.
            reader={readerOfOtherDetails}
        >
            {null}
        </Paging.Provider>
        <Paging.Provider
            paging={PagePaging}
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={undefined}
            // @ts-expect-error A reader given to the mount of a paging of a capability.
            reader={readerOfOtherRows}
        >
            {null}
        </Paging.Provider>
    </>
}

// The rows and the details are those of the paging a part or a hook is given, which is not bound.
export function Shown() {
    const { details, setDetails } = Paging.useDetails(GroupPaging)
    const refetch: () => Promise<Row[]> = Paging.useRefetch(GroupPaging)
    const loaded: readonly Row[] = Paging.useRows(GroupPaging)
    return <>
        <Paging.EndlessScroll paging={GroupPaging} renderer={row => row.name.toUpperCase()} />
        <Paging.LoadMore paging={GivenPaging} renderer={row => row.name.toUpperCase()} />
        <Paging.Empty paging={PagePaging}>Ingen treff.</Paging.Empty>
        <button onClick={() => setDetails({ ...details, name: details.name.trim() })} />
        <button onClick={() => void refetch()} />
        {loaded.length}
    </>
}

export function ShownRefused() {
    const { setDetails } = Paging.useDetails(GroupPaging)
    // @ts-expect-error Details the params do not take.
    setDetails({ name: 1 })
    // @ts-expect-error The rows are the paging's own, and are not changed by what reads them.
    const changeable: Row[] = Paging.useRows(GroupPaging)
    return <>
        {changeable.length}
        {/* @ts-expect-error Rows of another shape than the paging's. */}
        <Paging.EndlessScroll paging={GroupPaging} renderer={(row: { title: string }) => row.title} />
        {/* @ts-expect-error Rows of another shape than the paging's. */}
        <Paging.LoadMore paging={GroupPaging} renderer={(row: { title: string }) => row.title} />
        {/* @ts-expect-error What is no paging. */}
        <Paging.Empty paging={clientCapabilities}>Ingen treff.</Paging.Empty>
    </>
}

// @ts-expect-error A paging has no provider of its own, since Paging.Provider mounts it.
export type MountedByItself = (typeof PagePaging)['Provider']

// @ts-expect-error A paging has no context of its own, since the parts of Paging show it.
export type ReadByItself = (typeof PagePaging)['Context']
