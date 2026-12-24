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
    upload: {
        data: z.object({ files: z.array(z.instanceof(File)).max(2), ids: z.array(z.number()), credit: z.string() }),
        authorizer: Require.nothing(),
    },
})

const capabilities = defineCapabilities(contract, {
    upload: makeAction(defineOperation(contract.upload, { read: false, operation: ({ data }) => data.files.length })),
})

export const UploadSubmitter = Submitter.fromCapability({
    capability: capabilities.upload,
    inParts: { name: 'files', partsOf: pairsOfFiles },
}, ({ Field, Progress }) => <>
    <Field kind="files" name="files" label="Filer" />
    <Field kind="choices" name="ids" label="Bilder" options={[{ value: 1, label: 'Ett' }]} />
    {/* @ts-expect-error The files kind writes files, and this key takes numbers. */}
    <Field kind="files" name="ids" label="Filer" />
    {/* @ts-expect-error The files kind takes no accept. */}
    <Field kind="files" name="files" label="Filer" accept="image/*" />
    <Field kind="string" name="credit" label="Kreditering" />
    <Progress>{({ sent, of }) => `${sent} av ${of}`}</Progress>
</>)

export const IdsInPartsSubmitter = Submitter.fromCapability({
    capability: capabilities.upload,
    inParts: { name: 'ids', partsOf: pairs },
})

export const NotAListSubmitter = Submitter.fromCapability({
    capability: capabilities.upload,
    // @ts-expect-error A key whose value is no list.
    inParts: { name: 'credit', partsOf: pairs },
})

export const OtherListsPartsSubmitter = Submitter.fromCapability({
    capability: capabilities.upload,
    // @ts-expect-error Parts of another list than the one named.
    inParts: { name: 'ids', partsOf: pairsOfFiles },
})

export const RevertingSubmitter = Submitter.fromCapability({
    capability: capabilities.upload,
    inParts: { name: 'files', partsOf: pairsOfFiles },
    // @ts-expect-error Parts saved before a refused one cannot be put back.
    revertToDefaultsOnError: true,
})

export const WholeSubmitter = Submitter.fromCapability({
    capability: capabilities.upload,
    revertToDefaultsOnError: true,
}, members => <>
    <members.Field kind="string" name="credit" label="Kreditering" />
    {/* @ts-expect-error No progress in a form that sends nothing in parts. */}
    {members.Progress}
</>)

export const mounted = <>
    <Form.Form submitter={UploadSubmitter} />
    <Form.Form submitter={WholeSubmitter} autosave />
    {/* @ts-expect-error A form that sends a list in parts does not save itself. */}
    <Form.Form submitter={UploadSubmitter} autosave />
</>

function pairs<Item>(list: Item[]) {
    return list.flatMap((_, index) => (index % 2 === 0 ? [list.slice(index, index + 2)] : []))
}

function pairsOfFiles(files: File[]) {
    return pairs(files)
}
