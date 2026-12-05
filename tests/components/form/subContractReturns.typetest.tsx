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

// The result in a sub-service's form is what its entry says, and so is what a step is given.

const TagSubSubmitter = Form.SubSubmitter({ subContract: tagContract.create }, ({ Result, Step }) => <>
    <Result>
        {created => {
            const tag: { id: number, name: string } | undefined = created
            // @ts-expect-error What the operation gives beyond what its entry says is not read.
            void created?.createdAt
            // @ts-expect-error It may be undefined, before a submit has succeeded.
            void created.id
            return tag?.name
        }}
    </Result>
    <Step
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
</>)

const RenameTagSubSubmitter = Form.SubSubmitter({ subContract: tagContract.rename }, ({ Result }) => (
    <Result>
        {renamed => {
            // @ts-expect-error A result read where the entry says nothing of it.
            void renamed?.length
            return null
        }}
    </Result>
))

declare const givingAString: Omit<typeof ownerCapabilities.tag, 'action'> & {
    readonly action: (data: { data: { name: string } }) => Promise<ActionReturn<string>>,
}

export function implementTagSubmitters() {
    return {
        tag: TagSubSubmitter.implement(ownerCapabilities.tag),
        renameTag: RenameTagSubSubmitter.implement(ownerCapabilities.renameTag),
        // @ts-expect-error A capability whose action gives another shape than its entry says.
        misgiving: TagSubSubmitter.implement(givingAString),
    }
}
