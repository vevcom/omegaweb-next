'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
import useAction from '@/hooks/capabilities/useAction'
import { defineCapabilities, defineContract, defineSubContract, returns } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

// Forms of the binding: a plain one, and a sub-service's of notes with an owner whose authorizers pass when their data says
// so.

/**
 * How often a probe in a form's body has mounted and unmounted, which says whether the form was made anew, and each
 * `run` a read was given.
 */
export const probes = { mounted: 0, unmounted: 0, runs: new Set<unknown>() }

// `by` changes nothing of the verdict, so a test may change the authorizer's data and keep it.
const allowedByData = Require.custom<{ allowed: boolean, by?: string }>(
    ({ allowed }) => (allowed ? { success: true } : { success: false })
)

const noteContract = defineSubContract('boundTestNote', {
    update: { params: z.object({ noteId: z.number() }), data: z.object({ text: z.string() }) },
    readFrom: { params: z.object({ from: z.number() }), returns: returns<string[]>() },
})
const updateNote = defineSubOperation(noteContract.update, { operation: ({ data }) => data.text })
const readNotes = defineSubOperation(noteContract.readFrom, {
    operation: ({ params }) => ['a', 'b', 'c'].slice(params.from),
})

const contract = defineContract('boundTest', {
    rename: { params: z.object({ id: z.number() }), data: z.object({ name: z.string() }), authorizer: allowedByData },
    notes: noteContract.implement({
        implementationParams: z.object({ ownerId: z.number() }),
        authorizers: { update: allowedByData, readFrom: allowedByData },
    }),
})

export const capabilities = defineCapabilities(contract, {
    rename: makeAction(defineOperation(contract.rename, {
        authorizerData: () => ({ allowed: true }),
        operation: ({ data }) => data.name,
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

/** A read that is no form, given its owner's bound capability, which shows what it read. */
export function NotesRead({ capability }: { capability: ClientCapabilities.Of<typeof noteContract.readFrom> }) {
    const { authorized, run } = useAction(capability)
    const [read, setRead] = useState<string[]>([])
    useEffect(() => {
        probes.runs.add(run)
    }, [run])
    useEffect(() => {
        if (!authorized) return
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
