'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineSubOperation } from '@/services/serviceOperation'
import { z } from 'zod'

// A sub-service of notes and of tags, and an owner of both whose rule passes when its data says so.

const noteContract = defineSubContract('subSubmitterTestNote', {
    update: { params: z.object({ noteId: z.number() }), data: z.object({ text: z.string() }) },
})
const tagContract = defineSubContract('subSubmitterTestTag', {
    update: { params: z.object({ tagId: z.number() }), data: z.object({ text: z.string() }) },
})

const noteOperations = { update: defineSubOperation(noteContract.update, { operation: ({ data }) => data.text }) }
const tagOperations = { update: defineSubOperation(tagContract.update, { operation: ({ data }) => data.text }) }

const allowedByData = Require.custom<{ allowed: boolean }>(
    ({ allowed }) => (allowed ? { success: true } : { success: false })
)

const ownerContract = defineContract('owner', {
    updateNote: noteContract.update.implement({
        implementationParams: z.object({ ownerId: z.number() }),
        authorizer: allowedByData,
    }),
    updateTag: tagContract.update.implement({ authorizer: Require.nothing() }),
})

const ownerCapabilities = defineCapabilities(ownerContract, {
    updateNote: makeAction(noteOperations.update.implement(ownerContract.updateNote, {
        authorizerData: () => ({ allowed: true }),
        ownershipCheck: () => true,
    })),
    updateTag: makeAction(tagOperations.update.implement(ownerContract.updateTag, { ownershipCheck: () => true })),
})

export const {
    Submitter: NoteSubSubmitter,
    Field: NoteField,
    Editable: NoteEditable,
    Allowed: NoteAllowed,
} = Form.SubSubmitter({ subContract: noteContract.update })
export const { Submitter: TagSubSubmitter } = Form.SubSubmitter({ subContract: tagContract.update })

export const OwnerNoteSubmitter = NoteSubSubmitter.implement(ownerCapabilities.updateNote)
export const {
    Submitter: OwnNoteSubmitter,
    Field: OwnNoteField,
    Editable: OwnNoteEditable,
    Allowed: OwnNoteAllowed,
} = Form.Submitter({ capability: ownerCapabilities.updateNote })
export const OwnerTagSubmitter = TagSubSubmitter.implement(ownerCapabilities.updateTag)

export function NoteEditor() {
    return (
        <NoteSubSubmitter params={{ noteId: 1 }} defaultValues={{ text: 'Hei' }} submitText="Lagre notat">
            <NoteField kind="string" name="text" label="Tekst" />
        </NoteSubSubmitter>
    )
}
