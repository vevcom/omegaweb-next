import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const contract = defineContract('submitTypes', {
    save: {
        data: z.object({ name: z.string(), includeChildren: z.boolean().default(false), places: z.number() }),
        authorizer: Require.nothing(),
    },
    empty: { authorizer: Require.nothing() },
})
const noteContract = defineSubContract('submitTypesNote', {
    update: { data: z.object({ text: z.string(), pinned: z.boolean() }) },
})

const capabilities = defineCapabilities(contract, {
    save: makeAction(defineOperation(contract.save, { read: false, operation: () => undefined })),
    empty: makeAction(defineOperation(contract.empty, { read: true, operation: () => undefined })),
})

export const SaveSubmitter = Submitter.fromCapability({ capability: capabilities.save }, ({ Submit }) => <>
    <Submit sends={{ includeChildren: true }}>Lagre</Submit>
    <Submit sends={{ includeChildren: true, places: 3 }} color="neutral" className="w-auto!">Lagre</Submit>
    <Submit sends={{ places: 3 }} confirmation="Er du sikker?">Lagre</Submit>
    {/* @ts-expect-error A misspelt name. */}
    <Submit sends={{ includeChildern: true }}>Lagre</Submit>
    {/* @ts-expect-error A misspelt name beside a right one. */}
    <Submit sends={{ places: 3, includeChildern: true }}>Lagre</Submit>
    {/* @ts-expect-error A value of another type than the schema takes. */}
    <Submit sends={{ includeChildren: 'true' }}>Lagre</Submit>
    {/* @ts-expect-error No value for a name the schema must have. */}
    <Submit sends={{ places: undefined }}>Lagre</Submit>
    {/* @ts-expect-error Nothing said of what it sends, which is a Form.SubmitButton. */}
    <Submit>Lagre</Submit>
    {/* @ts-expect-error Which was pressed is the form's to know. */}
    <Submit sends={{ places: 3 }} pressed>Lagre</Submit>
</>)

export const SaveWithSubmitter = Submitter.fromCapability({ capability: capabilities.save }, ({ SaveWith }) => <>
    <SaveWith sends={{ includeChildren: true }} aria-label="Lagre for alle">Alle</SaveWith>
    {/* @ts-expect-error A misspelt name. */}
    <SaveWith sends={{ includeChildern: true }}>Alle</SaveWith>
    {/* @ts-expect-error A value of another type than the schema takes. */}
    <SaveWith sends={{ includeChildren: 'true' }}>Alle</SaveWith>
</>)

export const EmptySubmitter = Submitter.fromCapability({ capability: capabilities.empty }, ({ Submit }) => (
    // @ts-expect-error A name of a form whose schema has none.
    <Submit sends={{ name: 'Fest' }}>Lagre</Submit>
))

export const NoteSubmitter = Submitter.fromContract({ entry: noteContract.update }, ({ Field, Submit }) => <>
    <Field kind="string" name="text" label="Tekst" />
    <Submit sends={{ pinned: true }}>Fest</Submit>
    {/* @ts-expect-error A name of another form. */}
    <Submit sends={{ places: 3 }}>Fest</Submit>
</>)
