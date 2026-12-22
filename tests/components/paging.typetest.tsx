import { generatePaging } from '@/contexts/paging/PagingGenerator'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { PagingReader } from '@/contexts/paging/PagingGenerator'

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
    readPage: makeAction(defineOperation(contract.readPage, { operation: () => rows })),
    readGroupPage: makeAction(defineOperation(contract.readGroupPage, {
        authorizerData: () => ({ groupId: 1 }),
        operation: () => rows,
    })),
    readOne: makeAction(defineOperation(contract.readOne, { operation: () => rows })),
    readPageWithData: makeAction(defineOperation(contract.readPageWithData, { operation: () => rows })),
})

const clientCapabilities = ClientCapabilities.from(capabilities)

// The rows are what the action gives, so the cursor is read from one.
const [, PagingProvider] = generatePaging({
    capability: ClientCapabilities.under(clientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})

const [, GroupPagingProvider] = generatePaging({
    capability: ClientCapabilities.under(clientCapabilities, 'readGroupPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})

// A paging whose provider is handed its reader, as where it is mounted picks one.
const [, GivenPagingProvider] = generatePaging<Row, { id: number }, { name: string }>({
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
        <PagingProvider serverRenderedData={rows} startPage={{ page: 1, pageSize: 20 }} details={undefined}>
            {null}
        </PagingProvider>
        <GroupPagingProvider
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
            authorizerData={{ groupId: 1 }}
        >
            {null}
        </GroupPagingProvider>
        <GivenPagingProvider
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
            reader={reader}
        >
            {null}
        </GivenPagingProvider>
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
    generatePaging({
        // @ts-expect-error A capability that reads no page.
        capability: ClientCapabilities.under(clientCapabilities, 'readOne'),
        getCursor: () => ({ id: 1 }),
    })
    generatePaging({
        // @ts-expect-error A capability that takes data besides the paging.
        capability: ClientCapabilities.under(clientCapabilities, 'readPageWithData'),
        getCursor: () => ({ id: 1 }),
    })
    generatePaging({
        // @ts-expect-error A plain capability, which ClientCapabilities did not make.
        capability: capabilities.readPage,
        getCursor: () => ({ id: 1 }),
    })
    // @ts-expect-error A cursor the params do not take.
    generatePaging({
        capability: ClientCapabilities.under(clientCapabilities, 'readPage'),
        getCursor: ({ lastElement }) => ({ name: lastElement.name }),
    })
    return <>
        {/* @ts-expect-error The data the authorizer needs, left out. */}
        <GroupPagingProvider serverRenderedData={rows} startPage={{ page: 1, pageSize: 20 }} details={{ name: 'Vår' }}>
            {null}
        </GroupPagingProvider>
        <PagingProvider
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={undefined}
            // @ts-expect-error Data for an authorizer that needs none.
            authorizerData={{ groupId: 1 }}
        >
            {null}
        </PagingProvider>
        <GroupPagingProvider
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            // @ts-expect-error Details the params do not take.
            details={{ name: 1 }}
            authorizerData={{ groupId: 1 }}
        >
            {null}
        </GroupPagingProvider>
        {/* @ts-expect-error Rows of another shape than the action gives. */}
        <PagingProvider serverRenderedData={[{ id: '1' }]} startPage={{ page: 1, pageSize: 20 }} details={undefined}>
            {null}
        </PagingProvider>
        {/* @ts-expect-error A provider of a paging with no capability, handed no reader. */}
        <GivenPagingProvider serverRenderedData={rows} startPage={{ page: 1, pageSize: 20 }} details={{ name: 'Vår' }}>
            {null}
        </GivenPagingProvider>
        <GivenPagingProvider
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
            // @ts-expect-error A reader that gives rows of another shape.
            reader={readerOfOtherRows}
        >
            {null}
        </GivenPagingProvider>
        <GivenPagingProvider
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={{ name: 'Vår' }}
            // @ts-expect-error A reader that reads pages of other details.
            reader={readerOfOtherDetails}
        >
            {null}
        </GivenPagingProvider>
        <PagingProvider
            serverRenderedData={rows}
            startPage={{ page: 1, pageSize: 20 }}
            details={undefined}
            // @ts-expect-error A reader handed to the provider of a capability.
            reader={readerOfOtherRows}
        >
            {null}
        </PagingProvider>
    </>
}
