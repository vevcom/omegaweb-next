import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type CountSpec = { writes: number, props: { unit: string } }
type NoteSpec = { writes: string, props: { rows?: number } }

export const showsItsValue = Form.defineKind.controlled<CountSpec>(undefined, ({ field, unit }) => (
    <p>{typeof field.value === 'number' ? field.value : 0} {unit}</p>
))

export const startsFromItsValue = Form.defineKind.uncontrolled<NoteSpec>('', ({ field, rows }) => (
    <textarea rows={rows} defaultValue={typeof field.initialValue === 'string' ? field.initialValue : ''} />
))

export const carriesItsLabel = Form.defineKind.uncontrolled<NoteSpec>('', ({ field, label }) => (
    <textarea aria-label={label} defaultValue={typeof field.initialValue === 'string' ? field.initialValue : ''} />
), { label: 'Notat' })

export const readsAValueItIsNotGiven = Form.defineKind.uncontrolled<NoteSpec>('', ({ field }) => {
    // @ts-expect-error An uncontrolled kind is given the value it started from, and no live value.
    const held: unknown = field.value
    return <p>{typeof held === 'string' ? held : ''}</p>
})

export const readsWhatItStartedFrom = Form.defineKind.controlled<CountSpec>(undefined, ({ field }) => {
    // @ts-expect-error A controlled kind shows the live value, and is given no value it started from.
    const started: unknown = field.initialValue
    return <p>{typeof started === 'number' ? started : 0}</p>
})

export const setsAReader = Form.defineKind.controlled<NoteSpec>('', ({ field }) => {
    // @ts-expect-error A reader is made only when the form reads it, which a controlled kind does at every render.
    const setReader: unknown = field.setReader
    return <p>{typeof setReader}</p>
})

export const startsFromAReaderShowingItsValue = Form.defineKind.controlled<NoteSpec>('', ({ field }) => {
    // @ts-expect-error A reader set as what the field starts from is read at every render of a controlled kind too.
    const startFromReader: unknown = field.startFromReader
    return <p>{typeof startFromReader}</p>
})

export const showsBehindItsCopy = Form.defineKind.uncontrolled<NoteSpec>('', ({ field }) => {
    // @ts-expect-error What an uncontrolled kind shows is its own copy, which a value shown by the form would not be.
    const setShown: unknown = field.setShown
    return <p>{typeof setShown}</p>
})

const contract = defineContract('kindDefiners', {
    save: {
        data: z.object({ count: z.number(), note: z.string() }),
        authorizer: Require.nothing(),
    },
})

const capabilities = defineCapabilities(contract, {
    save: makeAction(defineOperation(contract.save, { read: false, operation: ({ data }) => data.count })),
})

declare const eitherNote: 'note' | 'labelledNote'

export const SaveSubmitter = Submitter.fromCapability(
    {
        capability: capabilities.save,
        kinds: { ...Form.kinds, count: showsItsValue, note: startsFromItsValue, labelledNote: carriesItsLabel },
    },
    ({ Field }) => <>
        <Field kind="count" name="count" label="Antall" unit="stk" />
        <Field kind="note" name="note" label="Notat" rows={3} />
        {/* @ts-expect-error A controlled kind on a name whose schema takes another value than it writes. */}
        <Field kind="count" name="note" label="Antall" unit="stk" />
        {/* @ts-expect-error An uncontrolled kind on a name whose schema takes another value than it writes. */}
        <Field kind="note" name="count" label="Notat" />
        {/* @ts-expect-error A controlled kind without a prop it takes. */}
        <Field kind="count" name="count" label="Antall" />
        {/* @ts-expect-error An uncontrolled kind given a prop of another kind. */}
        <Field kind="note" name="note" label="Notat" unit="stk" />
        <Field kind="labelledNote" name="note" />
        <Field kind="labelledNote" name="note" label="Merknad" />
        {/* @ts-expect-error A kind that carries no label, on a field that gives none. */}
        <Field kind="note" name="note" />
        {/* @ts-expect-error A field of a shared kind, which carries no label, that gives none. */}
        <Field kind="string" name="note" />
        {/* @ts-expect-error A kind that may be one carrying no label, on a field that gives none. */}
        <Field kind={eitherNote} name="note" />
        <Field kind={eitherNote} name="note" label="Notat" />
    </>,
)

// @ts-expect-error A kind written as an object, which no definer made, so nothing holds what it is handed.
export const handMadeKind: typeof showsItsValue = {
    emptyValue: undefined,
    Component: ({ field }) => <p>{String(field.value)}</p>,
    uncontrolled: true,
}
