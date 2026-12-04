'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { appHref } from '@/lib/sites/href'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { defineSoftCheck } from '@/services/softCheck'
import { useEffect } from 'react'
import { z } from 'zod'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { Awaitable } from '@/lib/awaitable'
import type { Rule } from '@/services/serviceContract'

// Forms of the new shape: plain ones, and a sub-service of notes with an owner whose rules pass when their data says so.

/** What each action was given, in the order it was given. */
export const received: { rename: unknown[], create: unknown[], group: unknown[], note: unknown[] } = {
    rename: [],
    create: [],
    group: [],
    note: [],
}

/** How often a probe in a form's body has mounted and unmounted, which says whether the form was made anew. */
export const probes = { mounted: 0, unmounted: 0 }

// `by` changes nothing of the verdict, so a test may change the rule's data and keep it.
const allowedByData = Require.custom<{ allowed: boolean, by?: string }>(
    ({ allowed }) => (allowed ? { success: true } : { success: false })
)

const noteContract = defineSubContract('newShapeTestNote', {
    update: { params: z.object({ noteId: z.number() }), data: z.object({ text: z.string() }) },
    destroy: { params: z.object({ noteId: z.number() }) },
})
const noteOperations = {
    update: defineSubOperation(noteContract.update, {
        operation: ({ data }) => {
            received.note.push(data)
            return data.text
        },
    }),
    destroy: defineSubOperation(noteContract.destroy, { operation: () => undefined }),
}

const contract = defineContract('newShapeTest', {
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
})

const capabilities = defineCapabilities(contract, {
    rename: makeAction(defineOperation(contract.rename, {
        authorizerData: () => ({ allowed: true }),
        operation: ({ params, data }) => void received.rename.push({ ...params, ...data }),
    })),
    create: makeAction(defineOperation(contract.create, {
        operation: ({ data }) => {
            received.create.push(data)
            return { key: `nøkkel ${data.name}` }
        },
    })),
    group: makeAction(defineOperation(contract.group, { operation: ({ data }) => void received.group.push(data) })),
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

export const RenameSubmitter = Form.NewSubmitter({ capability: capabilities.rename }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))

/** A form whose body is only a probe, with a label of the form's own. */
export const ProbedSubmitter = Form.NewSubmitter({ capability: capabilities.rename }, () => (props: { label: string }) => (
    <Probe label={props.label} />
))

/** A form with no field, which is a button. */
export const ButtonSubmitter = Form.NewSubmitter({ capability: capabilities.group, member: { type: 'COMMITTEE' } })

/** A form whose steps and placed button its page gives, as values of its own, and which shows what its action gave. */
export const CreateSubmitter = Form.NewSubmitter(
    { capability: capabilities.create, navigateOnSuccess: ({ name }, under: string) => appHref(`${under}/${String(name)}`) },
    ({ Field, Step, Result }) => (props: { beforeSave?: (values: { name: string }) => Awaitable<string | void> }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Step beforeSave={props.beforeSave} />
        <Result>{created => <p>{created === undefined ? 'Ingen ennå' : created.key}</p>}</Result>
        <Form.SubmitButton>Lag den</Form.SubmitButton>
    </>,
)

/** A form that saves itself, whose body is a field and nothing that needs a button. */
export const PlaceSubmitter = Form.NewSubmitter(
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

export const StepInAutosaveSubmitter = Form.NewSubmitter({ capability: capabilities.create }, ({ Step }) => <Step />)

const UpdateNoteSubSubmitter = Form.NewSubSubmitter({ subContract: noteContract.update }, ({ Field }) => (
    <Field kind="string" name="text" label="Tekst" />
))
const DestroyNoteSubSubmitter = Form.NewSubSubmitter({ subContract: noteContract.destroy })
const ProbedNoteSubSubmitter = Form.NewSubSubmitter(
    { subContract: noteContract.update },
    () => (props: { label: string }) => <Probe label={props.label} />,
)

/** A sub-service's factory, which implements every submitter of its own at once with an owner's capabilities. */
export function implementNoteSubmitters<UpdateRule extends Rule, DestroyRule extends Rule, ImplementationParams>(
    implemented: {
        update: ImplementedCapability<typeof noteContract.update, UpdateRule, ImplementationParams>,
        destroy: ImplementedCapability<typeof noteContract.destroy, DestroyRule, ImplementationParams>,
    },
) {
    const update = UpdateNoteSubSubmitter.implement(implemented.update)
    const destroy = DestroyNoteSubSubmitter.implement(implemented.destroy)
    const probed = ProbedNoteSubSubmitter.implement(implemented.update)
    return { update, destroy, probed }
}

/** The owner's object of submitters, whose notes' are nested as its capabilities are. */
export const ownerSubmitters = { notes: implementNoteSubmitters(capabilities.notes) }

function Probe({ label }: { label: string }) {
    useEffect(() => {
        probes.mounted++
        return () => {
            probes.unmounted++
        }
    }, [])
    return label
}
