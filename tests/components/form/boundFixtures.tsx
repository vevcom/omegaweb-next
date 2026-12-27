'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import useAction from '@/hooks/capabilities/useAction'
import { ServiceError } from '@/services/error'
import { defineCapabilities, defineContract, defineSubContract, returns } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { Paging } from '@/components/Paging/Paging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { useEffect, useState } from 'react'
import { z } from 'zod'

// Forms of the binding: a plain one, and a sub-service's of notes with an owner whose authorizers pass when their data says
// so.

/**
 * How often a probe in a form's body has mounted and unmounted, which says whether the form was made anew, and each
 * `run` a read was given.
 */
export const probes: {
    mounted: number,
    unmounted: number,
    runs: Set<unknown>,
    pagesRead: number,
    /** The page the server refuses, if any. */
    refusedPage: number | null,
} = {
    mounted: 0,
    unmounted: 0,
    runs: new Set(),
    pagesRead: 0,
    refusedPage: null,
}

// `by` changes nothing of the verdict, so a test may change the authorizer's data and keep it.
const allowedByData = Require.custom<{ allowed: boolean, by?: string }>(
    ({ allowed }) => (allowed ? { success: true } : { success: false })
)

const noteContract = defineSubContract('boundTestNote', {
    update: { params: z.object({ noteId: z.number() }), data: z.object({ text: z.string() }) },
    readFrom: { params: z.object({ from: z.number() }), returns: returns<string[]>() },
})
const updateNote = defineSubOperation(noteContract.update, { read: false, operation: ({ data }) => data.text })
const readNotes = defineSubOperation(noteContract.readFrom, {
    read: true,
    operation: ({ params }) => ['a', 'b', 'c'].slice(params.from),
})

const contract = defineContract('boundTest', {
    rename: { params: z.object({ id: z.number() }), data: z.object({ name: z.string() }), authorizer: allowedByData },
    readPage: {
        params: readPageInputSchemaObject(z.object({ id: z.number() }), z.undefined()),
        authorizer: allowedByData,
    },
    notes: noteContract.implement({
        implementationParams: z.object({ ownerId: z.number() }),
        authorizers: { update: allowedByData, readFrom: allowedByData },
    }),
})

export const capabilities = defineCapabilities(contract, {
    rename: makeAction(defineOperation(contract.rename, {
        read: false,
        authorizerData: () => ({ allowed: true }),
        operation: ({ data }) => data.name,
    })),
    readPage: makeAction(defineOperation(contract.readPage, {
        read: true,
        authorizerData: () => ({ allowed: true }),
        operation: ({ params }) => {
            probes.pagesRead++
            const { page } = params.paging.page
            if (page === probes.refusedPage) throw new ServiceError('BAD PARAMETERS', 'Listen er stengt')
            return page < 3 ? [{ id: page }] : []
        },
    })),
    notes: {
        update: makeAction(updateNote.implement(contract.notes.update, {
            authorizerData: () => ({ allowed: true }),
            ownershipCheck: () => true,
        })),
        readFrom: makeAction(readNotes.implement(contract.notes.readFrom, {
            authorizerData: () => ({ allowed: true }),
            ownershipCheck: () => true,
        })),
    },
})

/** A form whose body is a probe, with a label of the form's own. */
export const ProbedSubmitter = Submitter.fromCapability({
    capability: capabilities.rename,
}, () => (props: { label: string }) => (
    <Probe label={props.label} />
))

export const ProbedNoteSubmitter = Submitter.fromContract(
    { entry: noteContract.update },
    () => (props: { label: string }) => <Probe label={props.label} />,
)

/** The owner's capabilities of its notes, which the tests make its client capabilities from. */
export const ownerNoteCapabilities = capabilities.notes

const clientCapabilities = ClientCapabilities.from(capabilities)

export const RowPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(clientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})

const noRows: { id: number }[] = []
const startPage = { page: 0, pageSize: 1 }

/** A list whose paging is bound anew at each render. */
export function PagedRows({ allowed }: { allowed: boolean }) {
    return <Paging.Provider
        paging={PagingContext.bind(RowPaging, { authorizerData: { allowed } })}
        serverRenderedData={noRows}
        startPage={startPage}
        details={undefined}
    >
        <Rows />
    </Paging.Provider>
}

/** The rows, or the refusal, of the first page, asked for each time what reads it is another function. */
function Rows() {
    const refetch = Paging.useRefetch(RowPaging)
    useEffect(() => {
        probes.runs.add(refetch)
        if (probes.runs.size > 20) throw new Error('The list starts over without end: what reads it is not kept.')
        void refetch()
    }, [refetch])
    return <Paging.LoadMore paging={RowPaging} renderer={row => `rad ${row.id}`} />
}

/** The same list as pages show one, which loads more while its end is in view, and a way to start it over. */
export function ScrolledRows({ onRefetch }: { onRefetch: (refetch: () => Promise<unknown>) => void }) {
    return <Paging.Provider
        paging={PagingContext.bind(RowPaging, { authorizerData: { allowed: true } })}
        serverRenderedData={noRows}
        startPage={startPage}
        details={undefined}
    >
        <Paging.EndlessScroll paging={RowPaging} renderer={row => <p key={row.id}>rad {row.id}</p>} />
        <Refetch onRefetch={onRefetch} />
    </Paging.Provider>
}

const startOver = (refetch: () => Promise<unknown>) => void refetch()

/** The list, started over as it is first shown, where its end asks for a page from the rows before. */
export function RowsStartedOver() {
    return <Paging.Provider
        paging={PagingContext.bind(RowPaging, { authorizerData: { allowed: true } })}
        serverRenderedData={noRows}
        startPage={startPage}
        details={undefined}
    >
        <Refetch onRefetch={startOver} />
        <Paging.EndlessScroll paging={RowPaging} renderer={row => <p key={row.id}>rad {row.id}</p>} />
    </Paging.Provider>
}

function Refetch({ onRefetch }: { onRefetch: (refetch: () => Promise<unknown>) => void }) {
    const refetch = Paging.useRefetch(RowPaging)
    useEffect(() => {
        onRefetch(refetch)
    }, [refetch, onRefetch])
    return null
}

/** A read that is no form, given its owner's bound capability, which shows what it read. */
export function NotesRead({ capability }: { capability: ClientCapabilities.Of<typeof noteContract.readFrom> }) {
    const { authorized, run } = useAction(capability)
    const [read, setRead] = useState<string[]>([])
    useEffect(() => {
        probes.runs.add(run)
    }, [run])
    useEffect(() => {
        if (!authorized) return
        if (probes.runs.size > 20) throw new Error('The read runs without end: its run is not kept.')
        void run({ params: { from: 1 } }).then(result => setRead(result.success ? result.data : ['refused']))
    }, [authorized, run])
    return authorized ? read.join(',') : 'nei'
}

function Probe({ label }: { label: string }) {
    useEffect(() => {
        probes.mounted++
        return () => {
            probes.unmounted++
        }
    }, [])
    return label
}
