'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { appHref } from '@/lib/sites/href'
import { makeAction } from '@/lib/capabilities/makeAction'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { defineSoftCheck } from '@/services/softCheck'
import { useEffect } from 'react'
import { z } from 'zod'
import type { Awaitable } from '@/lib/awaitable'

// Declared forms: plain ones, and a sub-service of notes with an owner whose authorizers pass when their data says so.

/** What each action was given, in the order it was given. */
export const received: { rename: unknown[], create: unknown[], group: unknown[], note: unknown[] } = {
    rename: [],
    create: [],
    group: [],
    note: [],
}

/** How often a probe in a form's body has mounted and unmounted, which says whether the form was made anew. */
export const probes = { mounted: 0, unmounted: 0 }

// `by` changes nothing of the verdict, so a test may change the authorizer's data and keep it.
const allowedByData = Require.custom<{ allowed: boolean, by?: string }>(
    ({ allowed }) => (allowed ? { success: true } : { success: false })
)

const noteContract = defineSubContract('submitterTestNote', {
    update: { params: z.object({ noteId: z.number() }), data: z.object({ text: z.string() }) },
    destroy: { params: z.object({ noteId: z.number() }) },
})
const noteOperations = {
    update: defineSubOperation(noteContract.update, {
        read: false,
        operation: ({ data }) => {
            received.note.push(data)
            return data.text
        },
    }),
    destroy: defineSubOperation(noteContract.destroy, { read: true, operation: () => undefined }),
}

const contract = defineContract('submitterTest', {
    rename: { params: z.object({ id: z.number() }), data: z.object({ name: z.string() }), authorizer: allowedByData },
    create: { data: z.object({ name: z.string(), location: z.string().optional() }), authorizer: Require.nothing() },
    publish: {
        authorizer: Require.nothing(),
        softCheck: defineSoftCheck<{ location?: string }>({ location: true }, (place, flag) => {
            if (!place.location) flag('missing', ['location'], 'Sett et sted')
        }),
    },
    group: {
        data: z.discriminatedUnion('type', [
            z.object({ type: z.literal('SUB_GROUP'), name: z.string() }),
            z.object({ type: z.literal('COMMITTEE'), name: z.string(), committeeId: z.number().nullable() }),
        ]),
        authorizer: Require.nothing(),
    },
    notes: noteContract.implement({
        implementationParams: z.object({ ownerId: z.number() }),
        authorizers: { update: allowedByData, destroy: allowedByData },
    }),
    updateShortNote: {
        ...noteContract.update.implement({ authorizer: Require.nothing() }),
        data: z.object({ text: z.string().max(4, 'Høyst 4 tegn') }),
    },
})

const capabilities = defineCapabilities(contract, {
    rename: makeAction(defineOperation(contract.rename, {
        read: false,
        authorizerData: () => ({ allowed: true }),
        operation: ({ params, data }) => void received.rename.push({ ...params, ...data }),
    })),
    create: makeAction(defineOperation(contract.create, {
        read: false,
        operation: ({ data }) => {
            received.create.push(data)
            return { key: `nøkkel ${data.name}` }
        },
    })),
    group: makeAction(defineOperation(contract.group, {
        read: false,
        operation: ({ data }) => void received.group.push(data),
    })),
    updateShortNote: makeAction(noteOperations.update.implement(contract.updateShortNote, { ownershipCheck: () => true })),
    notes: {
        update: makeAction(noteOperations.update.implement(contract.notes.update, {
            authorizerData: () => ({ allowed: true }),
            ownershipCheck: () => true,
        })),
        destroy: makeAction(noteOperations.destroy.implement(contract.notes.destroy, {
            authorizerData: () => ({ allowed: true }),
            ownershipCheck: () => true,
        })),
    },
})

export const RenameSubmitter = Submitter.fromCapability({ capability: capabilities.rename }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))

/** A form whose body is only a probe, with a label of the form's own. */
export const ProbedSubmitter = Submitter.fromCapability({
    capability: capabilities.rename,
}, () => (props: { label: string }) => (
    <Probe label={props.label} />
))

/** A form with no field, which is a button. */
export const ButtonSubmitter = Submitter.fromCapability({ capability: capabilities.group, member: { type: 'COMMITTEE' } })

/** A form whose steps and placed button its page gives, as values of its own, and which shows what its action gave. */
export const CreateSubmitter = Submitter.fromCapability(
    { capability: capabilities.create, navigateOnSuccess: ({ name }, under: string) => appHref(`${under}/${String(name)}`) },
    ({ Field, Step, Result }) => (props: { beforeSave?: (values: { name: string }) => Awaitable<string | void> }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Step beforeSave={props.beforeSave} />
        <Result>{created => <p>{created === undefined ? 'Ingen ennå' : created.key}</p>}</Result>
        <Form.SubmitButton>Lag den</Form.SubmitButton>
    </>,
)

/** A form that saves itself, whose body is a field and nothing that needs a button. */
export const PlaceSubmitter = Submitter.fromCapability(
    {
        capability: capabilities.create,
        softCheck: capabilities.publish,
        kinds: { ...Form.kinds, shout: Form.defineKind.controlled<{ writes: string, props: object }>('', ({ field }) => (
            <b>{typeof field.value === 'string' ? field.value.toUpperCase() : ''}</b>
        )) },
    },
    ({ Field }) => <>
        <Field kind="shout" name="name" label="Navn" />
        <Field kind="string" name="location" label="Sted" />
    </>,
)

export const StepInAutosaveSubmitter = Submitter.fromCapability({ capability: capabilities.create }, ({ Step }) => <Step />)

export const UpdateNoteSubmitter = Submitter.fromContract({ entry: noteContract.update }, ({ Field }) => (
    <Field kind="string" name="text" label="Tekst" />
))
export const DestroyNoteSubmitter = Submitter.fromContract({ entry: noteContract.destroy })

/** The update of an owner whose notes are shorter than those of the sub-contract. */
export const UpdateShortNoteSubmitter = Submitter.setCapability(
    UpdateNoteSubmitter,
    ClientCapabilities.under(ClientCapabilities.from(capabilities), 'updateShortNote'),
)

/** The owner's capabilities of its notes, which the tests make its client capabilities from. */
export const ownerNoteCapabilities = capabilities.notes

function Probe({ label }: { label: string }) {
    useEffect(() => {
        probes.mounted++
        return () => {
            probes.unmounted++
        }
    }, [])
    return label
}
