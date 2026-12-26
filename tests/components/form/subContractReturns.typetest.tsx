import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract, defineSubContract, returns } from '@/services/serviceContract'
import { defineSubOperation } from '@/services/serviceOperation'
import useAction from '@/hooks/capabilities/useAction'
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
        read: false,
        operation: ({ data }) => ({ id: 1, name: data.name, createdAt: new Date() }),
    }),
    rename: defineSubOperation(tagContract.rename, { read: false, operation: ({ data }) => data.name }),
}

defineSubOperation(tagContract.create, {
    read: false,
    // @ts-expect-error An operation that gives another shape than its entry says.
    operation: ({ data }) => ({ name: data.name }),
})

defineSubOperation(tagContract.create, {
    read: false,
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

const TagSubmitter = Submitter.fromContract({ entry: tagContract.create }, ({ Result, Step }) => <>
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

const RenameTagSubmitter = Submitter.fromContract({ entry: tagContract.rename }, ({ Result }) => (
    <Result>
        {renamed => {
            // @ts-expect-error A result read where the entry says nothing of it.
            void renamed?.length
            return null
        }}
    </Result>
))

const ownerClientCapabilities = ClientCapabilities.from(ownerCapabilities)

export const implemented = [
    Submitter.setCapability(TagSubmitter, ClientCapabilities.under(ownerClientCapabilities, 'tag')),
    Submitter.setCapability(RenameTagSubmitter, ClientCapabilities.under(ownerClientCapabilities, 'renameTag')),
]

// A capability whose action gives another shape than its entry says is refused wherever it is called.

declare const givingAString: Omit<typeof ownerCapabilities.tag, 'action'> & {
    readonly action: (data: { data: { name: string } }) => Promise<ActionReturn<string>>,
}

const misgivingClientCapabilities = ClientCapabilities.from({
    tag: givingAString,
    tags: { create: givingAString, rename: ownerCapabilities.renameTag },
})
const misgivingTag = ClientCapabilities.under(misgivingClientCapabilities, 'tag')

function CreatesTag(props: { capability: ClientCapabilities.Of<typeof tagContract.create> }) {
    return <Form.Form submitter={Submitter.setCapability(TagSubmitter, props.capability)} />
}

function CreatesTags(props: { capabilities: ClientCapabilities.Of<typeof tagContract, 'create'> }) {
    return <CreatesTag capability={ClientCapabilities.under(props.capabilities, 'create')} />
}

export function Misgiving() {
    // @ts-expect-error Read through the owner.
    useAction(misgivingTag)
    return <>
        <CreatesTag capability={ClientCapabilities.under(ownerClientCapabilities, 'tag')} />
        {/* @ts-expect-error Handed to a component that calls it. */}
        <CreatesTag capability={misgivingTag} />
        {/* @ts-expect-error Handed among the capabilities of the sub-contract. */}
        <CreatesTags capabilities={ClientCapabilities.under(misgivingClientCapabilities, 'tags')} />
    </>
}

export const misgiving = [
    // @ts-expect-error Given its form.
    Submitter.setCapability(TagSubmitter, misgivingTag),
]
