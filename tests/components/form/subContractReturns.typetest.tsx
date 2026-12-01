import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract, defineSubContract, returns } from '@/services/serviceContract'
import { defineSubOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { ActionReturn } from '@/services/actionTypes'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const tagId = z.object({ id: z.number() })
const tagName = z.object({ name: z.string() })

const tagContract = defineSubContract('returnsTestTag', {
    create: { data: tagName, returns: returns<{ id: number, name: string }>() },
    rename: { params: tagId, data: tagName },
})

// An operation gives what its entry says, and may give more.

const tagOperations = {
    create: defineSubOperation(tagContract.create, {
        operation: ({ data }) => ({ id: 1, name: data.name, createdAt: new Date() }),
    }),
    rename: defineSubOperation(tagContract.rename, { operation: ({ data }) => data.name }),
}

defineSubOperation(tagContract.create, {
    // @ts-expect-error An operation that gives another shape than its entry says.
    operation: ({ data }) => ({ name: data.name }),
})

defineSubOperation(tagContract.create, {
    // @ts-expect-error The same, given in a promise.
    operation: () => Promise.resolve('tag'),
})

const ownerContract = defineContract('owner', {
    tag: tagContract.create.implement({ authorizer: Require.nothing() }),
    renameTag: tagContract.rename.implement({ authorizer: Require.nothing() }),
})

const ownerCapabilities = defineCapabilities(ownerContract, {
    tag: makeAction(tagOperations.create.implement(ownerContract.tag, { ownershipCheck: () => true })),
    renameTag: makeAction(tagOperations.rename.implement(ownerContract.renameTag, { ownershipCheck: () => true })),
})

// The result under a sub-submitter is what its entry says.

export const {
    Submitter: TagSubSubmitter,
    Result: TagResult,
    Step: TagStep,
} = Form.SubSubmitter({ subContract: tagContract.create })
export const { Submitter: RenameTagSubSubmitter, Result: RenamedTagResult } = Form.SubSubmitter({
    subContract: tagContract.rename,
})
export const OwnerTagSubmitter = TagSubSubmitter.implement(ownerCapabilities.tag)
export const OwnerRenameTagSubmitter = RenameTagSubSubmitter.implement(ownerCapabilities.renameTag)

declare const givingAString: Omit<typeof ownerCapabilities.tag, 'action'> & {
    readonly action: (data: { data: { name: string } }) => Promise<ActionReturn<string>>,
}
// @ts-expect-error A capability whose action gives another shape than its entry says.
export const MisgivingTagSubmitter = TagSubSubmitter.implement(givingAString)

export function ShownTag() {
    return <>
        <TagResult>
            {created => {
                const tag: { id: number, name: string } | undefined = created
                // @ts-expect-error What the operation gives beyond what its entry says is not read.
                void created?.createdAt
                // @ts-expect-error It may be undefined, before a submit has succeeded.
                void created.id
                return tag?.name
            }}
        </TagResult>
        <RenamedTagResult>
            {renamed => {
                // @ts-expect-error A result read where the entry says nothing of it.
                void renamed?.length
                return null
            }}
        </RenamedTagResult>
    </>
}

export function TagSteps() {
    return <TagStep
        afterSave={async (created, sent) => {
            const tag: { id: number, name: string } = created
            // @ts-expect-error What the operation gives beyond what its entry says is not read.
            void created.createdAt
            // What was sent is what the entry's data takes.
            const name: string = sent.name
            // @ts-expect-error A key the entry's data lacks.
            void sent.id
            await Promise.resolve([tag, name])
        }}
    />
}
