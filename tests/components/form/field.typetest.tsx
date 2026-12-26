import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const contract = defineContract('contract', {
    saveNote: {
        data: z.object({
            title: z.string(),
            note: z.string().optional(),
            nickname: z.string().nullable(),
            count: z.number().nullable(),
            type: z.enum(['OPEN', 'CLOSED']),
        }),
        authorizer: Require.nothing(),
    },
    saveCount: {
        data: z.object({ count: z.number(), unit: z.string() }),
        authorizer: Require.nothing(),
    },
    destroyNote: {
        params: z.object({ id: z.number() }),
        authorizer: Require.nothing(),
    },
    saveEvent: {
        data: z.object({
            name: z.string(),
            start: z.date(),
            end: z.date().nullable(),
            deadline: z.date().optional(),
            published: z.boolean(),
            hostId: z.number().int().nullable(),
            seats: z.number(),
            type: z.enum(['OPEN', 'CLOSED']),
            hostIds: z.array(z.number()),
            tagIds: z.number().array(),
            audiences: z.enum(['STUDENTS', 'ALUMNI']).array(),
            openDays: z.date().array(),
            flags: z.boolean().array(),
        }),
        authorizer: Require.nothing(),
    },
})

const capabilities = defineCapabilities(contract, {
    saveNote: makeAction(defineOperation(contract.saveNote, { read: false, operation: ({ data }) => data.title })),
    saveCount: makeAction(defineOperation(contract.saveCount, { read: false, operation: ({ data }) => data.count })),
    destroyNote: makeAction(defineOperation(contract.destroyNote, { read: true, operation: ({ params }) => params.id })),
    saveEvent: makeAction(defineOperation(contract.saveEvent, { read: false, operation: ({ data }) => data.name })),
})

export const NoteSubmitter = Submitter.fromCapability({ capability: capabilities.saveNote }, ({ Field }) => <>
    <Field kind="string" name="title" label="Tittel" className="w-full" />
    <Field kind="text" name="title" label="Tittel" placeholder="Tittel" />
    {/* A key that may be left out and a key that may be null take a string, so a string field fits them. */}
    <Field kind="string" name="note" label="Notat" />
    <Field kind="text" name="nickname" label="Kallenavn" />
    <Field kind="number" name="count" label="Antall" />
    {/* @ts-expect-error A misspelt name. */}
    <Field kind="string" name="titel" label="Tittel" />
    {/* @ts-expect-error A name of the wrong kind: the schema takes a number there, and the field writes a string. */}
    <Field kind="string" name="count" label="Antall" />
    {/* @ts-expect-error A name of the wrong kind: the schema takes two words there, and not any string. */}
    <Field kind="text" name="type" label="Type" />
    {/* @ts-expect-error A prop of another kind: a string field has no placeholder. */}
    <Field kind="string" name="title" label="Tittel" placeholder="Tittel" />
    {/* @ts-expect-error A name of the wrong kind: the schema takes a string there, and the field writes a number. */}
    <Field kind="number" name="title" label="Tittel" />
    {/* @ts-expect-error A kind the table lacks. */}
    <Field kind="color" name="title" label="Tittel" />
</>)

export const CountSubmitter = Submitter.fromCapability({ capability: capabilities.saveCount }, ({ Field }) => <>
    <Field kind="string" name="unit" label="Enhet" />
    {/* @ts-expect-error A number that may not be none: an emptied number field writes none, which the schema must take. */}
    <Field kind="number" name="count" label="Antall" />
    {/* @ts-expect-error The name of another form's schema. */}
    <Field kind="string" name="title" label="Tittel" />
</>)

// A form with no fields.
export const DestroyNoteSubmitter = Submitter.fromCapability({ capability: capabilities.destroyNote })

export const EventSubmitter = Submitter.fromCapability({
    capability: capabilities.saveEvent,
}, ({ Field, Show, Values }) => <>
    <Field kind="date" name="start" label="Start" includeTime />
    {/* A date that may be none takes a date. */}
    <Field kind="date" name="end" label="Slutt" />
    <Field kind="clearableDate" name="end" label="Slutt" />
    {/* @ts-expect-error A date that may not be none cannot be cleared. */}
    <Field kind="clearableDate" name="start" label="Start" />
    {/* @ts-expect-error Nor can one that may only be left out, which an update takes as no change. */}
    <Field kind="clearableDate" name="deadline" label="Frist" />
    <Field kind="boolean" name="published" label="Publisert" />
    <Field
        kind="select"
        name="hostId"
        label="Vert"
        options={[{ value: null, label: 'Ingen' }, { value: 3, label: 'Vevcom' }]}
    />
    <Field kind="select" name="type" label="Type" options={[{ value: 'OPEN', label: 'Åpen' }]} />
    <Field kind="select" name="name" label="Navn" options={[{ value: 'Bedpres', label: 'Bedpres' }]} />
    <Field kind="order" name="hostIds" label="Verter" renderItem={id => id} />
    <Field kind="choices" name="tagIds" label="Tagger" options={[{ value: 3, label: <b>Bedpres</b> }]} />
    {/* Choices fit a list of words too. */}
    <Field kind="choices" name="audiences" label="Publikum" options={[{ value: 'ALUMNI', label: 'Alumni' }]} />
    <Field kind="users" name="hostIds" label="Verter" known={[{ id: 3, firstname: 'Kari', lastname: 'Nordmann' }]} />
    {/* A key that takes one number, also one that may be none, takes the user picked. */}
    <Field kind="user" name="hostId" label="Vert" />
    <Field kind="user" name="seats" label="Plasser" />
    <Field kind="license" name="hostId" label="Lisens" />
    {/* @ts-expect-error A date field on a key that takes a string. */}
    <Field kind="date" name="name" label="Navn" />
    {/* @ts-expect-error A string field on a key that takes a date. */}
    <Field kind="string" name="start" label="Start" />
    {/* @ts-expect-error A boolean field on a key that takes a string. */}
    <Field kind="boolean" name="name" label="Navn" />
    {/* @ts-expect-error A number field on a key that takes a boolean. */}
    <Field kind="number" name="published" label="Publisert" />
    {/* @ts-expect-error A select on a key that takes a boolean, which is no word, number or none. */}
    <Field kind="select" name="published" label="Publisert" options={[]} />
    {/* @ts-expect-error A select on a key that takes a date: no option can hold one. */}
    <Field kind="select" name="start" label="Start" options={[{ value: new Date(), label: 'Nå' }]} />
    {/* @ts-expect-error A select on a key that takes a date, also with no option. */}
    <Field kind="select" name="start" label="Start" options={[]} />
    {/* @ts-expect-error A select on a key that may be left out and otherwise takes a date. */}
    <Field kind="select" name="deadline" label="Frist" options={[]} />
    {/* @ts-expect-error An option the key does not take: the schema takes two words there. */}
    <Field kind="select" name="type" label="Type" options={[{ value: 'DRAFT', label: 'Utkast' }]} />
    {/* @ts-expect-error An option of none for a key that takes a number and not none. */}
    <Field kind="select" name="seats" label="Plasser" options={[{ value: null, label: 'Ingen' }]} />
    {/* @ts-expect-error A word for a key that takes a number. */}
    <Field kind="select" name="hostId" label="Vert" options={[{ value: '3', label: 'Vevcom' }]} />
    {/* @ts-expect-error A select with no options. */}
    <Field kind="select" name="hostId" label="Vert" />
    {/* @ts-expect-error Choices on a key that takes one word and not a list. */}
    <Field kind="choices" name="type" label="Type" options={[{ value: 'OPEN', label: 'Åpen' }]} />
    {/* @ts-expect-error A choice the key does not take: the schema takes a list of two words there. */}
    <Field kind="choices" name="audiences" label="Publikum" options={[{ value: 'STAFF', label: 'Ansatte' }]} />
    {/* @ts-expect-error A word for a key that takes a list of numbers. */}
    <Field kind="choices" name="tagIds" label="Tagger" options={[{ value: '3', label: 'Bedpres' }]} />
    {/* @ts-expect-error Choices on a list of dates, even with no options: a box writes words or numbers. */}
    <Field kind="choices" name="openDays" label="Åpne dager" options={[]} />
    {/* @ts-expect-error Choices on a list of yes and no, even with no options. */}
    <Field kind="choices" name="flags" label="Flagg" options={[]} />
    {/* @ts-expect-error A prop of another kind: a boolean field has no time. */}
    <Field kind="boolean" name="published" label="Publisert" includeTime />
    {/* @ts-expect-error An order on a key that takes one number and not a list of them. */}
    <Field kind="order" name="seats" label="Plasser" renderItem={id => id} />
    {/* @ts-expect-error Users on a key that takes one number and not a list of them. */}
    <Field kind="users" name="seats" label="Plasser" />
    {/* @ts-expect-error Users on a list of words. */}
    <Field kind="users" name="audiences" label="Publikum" />
    {/* @ts-expect-error Users on a list of dates. */}
    <Field kind="users" name="openDays" label="Åpne dager" />
    {/* @ts-expect-error A user on a key that takes a list of numbers. */}
    <Field kind="user" name="hostIds" label="Verter" />
    {/* @ts-expect-error A user on a key that takes words. */}
    <Field kind="user" name="name" label="Navn" />
    {/* @ts-expect-error A license on a key that takes a number and not none. */}
    <Field kind="license" name="seats" label="Lisens" />
    {/* @ts-expect-error A license on a key that takes words. */}
    <Field kind="license" name="name" label="Lisens" />
    {/* @ts-expect-error A prop of another kind: the license field reads its options itself. */}
    <Field kind="license" name="hostId" label="Lisens" options={[]} />
    <Show field="published" is={true}><Field kind="date" name="end" label="Slutt" /></Show>
    <Show field="type" is="OPEN">Åpen</Show>
    <Show field="hostId" is={null}>Ingen vert</Show>
    {/* @ts-expect-error A field the schema lacks. */}
    <Show field="publishd" is={true}>Publisert</Show>
    {/* @ts-expect-error A value the field cannot hold: the schema takes a boolean there. */}
    <Show field="published" is="on">Publisert</Show>
    {/* @ts-expect-error A value the field cannot hold: the schema takes two words there. */}
    <Show field="type" is="DRAFT">Utkast</Show>
    {/* @ts-expect-error A date, which is compared by what it is and not by when, so no date is ever the field's. */}
    <Show field="start" is={new Date()}>Start</Show>
    {/* @ts-expect-error The field of another form's schema. */}
    <Show field="count" is={2}>To</Show>
    <Values of={['name', 'end', 'published']}>
        {values => {
            expectTrue<Equal<typeof values, readonly [string | undefined, Date | null | undefined, boolean | undefined]>>()
            return values.join()
        }}
    </Values>
    {/* As it was last saved, typed as the value as it changes. */}
    <Values of={['end', 'start']} saved>
        {values => {
            expectTrue<Equal<typeof values, readonly [Date | null | undefined, Date | undefined]>>()
            return values.join()
        }}
    </Values>
    <Values of={['seats']}>
        {([seats]) => {
            // @ts-expect-error A key that takes a number gives no string.
            const asText: string | undefined = seats
            return asText
        }}
    </Values>
    {/* @ts-expect-error A name the schema lacks. */}
    <Values of={['name', 'nme']}>{() => null}</Values>
    {/* @ts-expect-error A prop the component does not take. */}
    <Values of={['name']} sent>{() => null}</Values>
    {/* @ts-expect-error A function that takes more values than are named. */}
    <Values of={['name']}>{([name, start]) => `${name}${String(start)}`}</Values>
</>)

export const mounted = <>
    <Form.Form
        submitter={NoteSubmitter}
        submitText="Lagre"
        submitColor="neutral"
        confirmation={{ confirm: true, text: 'Sikker?' }}
        defaultValues={{ title: 'Tittel', nickname: null, count: 2 }}
    />
    <Form.Form submitter={EventSubmitter} defaultValues={{ start: new Date(), hostId: null }} />
    <Form.Form
        submitter={Submitter.bind(DestroyNoteSubmitter, { params: { id: 1 } })}
        submitText="Slett"
        submitColor="error"
    />
</>

// A form that cannot be submitted now, and one that saves itself, which has no button to disable.
export const disabled = <>
    <Form.Form submitter={Submitter.bind(DestroyNoteSubmitter, { params: { id: 1 } })} disabled />
    <Form.Form submitter={NoteSubmitter} autosave disabled={undefined} />
    {/* @ts-expect-error Disabled beside autosave. */}
    <Form.Form submitter={NoteSubmitter} autosave disabled />
    {/* @ts-expect-error Disabled beside autosave, also when false. */}
    <Form.Form submitter={NoteSubmitter} autosave disabled={false} />
</>

export const refusedAtTheMount = <>
    {/* @ts-expect-error A default value of the wrong type: the schema takes a number there. */}
    <Form.Form submitter={NoteSubmitter} defaultValues={{ count: '2' }} />
    {/* @ts-expect-error A default value under a name the schema lacks. */}
    <Form.Form submitter={NoteSubmitter} defaultValues={{ titel: 'Tittel' }} />
    {/* @ts-expect-error A default value for a form whose capability takes no data. */}
    <Form.Form submitter={Submitter.bind(DestroyNoteSubmitter, { params: { id: 1 } })} defaultValues={{}} />
    {/* @ts-expect-error A color the submit button lacks. */}
    <Form.Form submitter={NoteSubmitter} submitColor="red" />
    {/* @ts-expect-error A default value of the wrong type: the schema takes a date there. */}
    <Form.Form submitter={EventSubmitter} defaultValues={{ start: '2026-03-01' }} />
</>

type Equal<Left, Right> =
    (<Probe>() => Probe extends Left ? 1 : 2) extends (<Probe>() => Probe extends Right ? 1 : 2) ? true : false

function expectTrue<Check extends true>(): Check | void {}
