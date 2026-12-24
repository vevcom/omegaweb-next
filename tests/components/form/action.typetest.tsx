import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const contract = defineContract('contract', {
    move: {
        params: z.object({ id: z.number() }),
        data: z.object({ direction: z.enum(['UP', 'DOWN']) }),
        authorizer: Require.userId(),
    },
    count: {
        params: z.object({ name: z.string() }),
        authorizer: Require.nothing(),
    },
    create: {
        data: z.object({ name: z.string() }),
        authorizer: Require.nothing(),
    },
    readAll: {
        authorizer: Require.nothing(),
    },
})

const capabilities = defineCapabilities(contract, {
    move: makeAction(defineOperation(contract.move, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: ({ data }) => data.direction,
    })),
    count: makeAction(defineOperation(contract.count, { read: true, operation: ({ params }) => params.name.length })),
    create: makeAction(defineOperation(contract.create, { read: false, operation: ({ data }) => ({ key: data.name }) })),
})

const clientCapabilities = ClientCapabilities.from(capabilities)
const moveCapability = ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'move'), {
    authorizerData: { userId: 1 },
})
const countCapability = ClientCapabilities.under(clientCapabilities, 'count')

export function Taken() {
    const move = useAction(moveCapability)
    const count = useAction(countCapability)
    const create = useAction(ClientCapabilities.under(clientCapabilities, 'create'))
    void move.run({ params: { id: 1 }, data: { direction: 'UP' } })
    void create.run({ data: { name: 'Nøkkel' } })
    // What the action gives is what the run gives.
    void count.run({ params: { name: 'Vår' } }).then(result => {
        const counted: number | undefined = result.success ? result.data : undefined
        return counted
    })
    return move.authorized
}

export function Refused() {
    const move = useAction(moveCapability)
    const count = useAction(countCapability)
    // @ts-expect-error A run of a capability that takes data, without it.
    void move.run({ params: { id: 1 } })
    // @ts-expect-error A run of a capability that takes params, without them.
    void move.run({ data: { direction: 'UP' } })
    // @ts-expect-error Params of the wrong shape: the schema takes a number.
    void move.run({ params: { id: '1' }, data: { direction: 'UP' } })
    // @ts-expect-error Params under a name the schema lacks.
    void move.run({ params: { name: 'Vår' }, data: { direction: 'UP' } })
    // @ts-expect-error Data the schema does not take: it takes two words there.
    void move.run({ params: { id: 1 }, data: { direction: 'LEFT' } })
    // @ts-expect-error Data given to a capability that takes none.
    void count.run({ params: { name: 'Vår' }, data: { name: 'Vår' } })
    // @ts-expect-error The data the authorizer needs, left out.
    useAction(ClientCapabilities.under(clientCapabilities, 'move'))
    // @ts-expect-error Data for an authorizer that needs none.
    useAction(ClientCapabilities.bind(countCapability, { authorizerData: { userId: 1 } }))
    // @ts-expect-error A plain capability, which ClientCapabilities did not make.
    useAction(capabilities.count)
    // @ts-expect-error A plain capability with its authorizer's data beside it.
    useAction(capabilities.move, { authorizerData: { userId: 1 } })
    // @ts-expect-error The authorizer's data beside a client capability, and not bound to it.
    useAction(ClientCapabilities.under(clientCapabilities, 'move'), { authorizerData: { userId: 1 } })
    // @ts-expect-error A capability with no action, which only a page decides.
    useAction(ClientCapabilities.under(clientCapabilities, 'readAll'))
    void count.run({ params: { name: 'Vår' } }).then(result => {
        // @ts-expect-error What the action gives is a number, and no string.
        const counted: string | undefined = result.success ? result.data : undefined
        return counted
    })
}

// What the action gave is typed by the capability in the form's body, and so is what a step is given.

export const CreateSubmitter = Submitter.fromCapability({ capability: capabilities.create }, ({ Result, Step }) => <>
    <Result>
        {created => {
            // What the action gave is typed by the capability, and undefined before a submit has succeeded.
            const key: string | undefined = created?.key
            // @ts-expect-error A key the action's result lacks.
            void created?.id
            // @ts-expect-error It may be undefined, before a submit has succeeded.
            void created.key
            return key
        }}
    </Result>
    <Step
        beforeSave={sent => {
            // What is sent, as the action's data takes it.
            const name: string = sent.name
            // @ts-expect-error A key the data lacks.
            void sent.id
            return name === '' ? 'Navnet er tomt' : undefined
        }}
        afterSave={(created, sent) => {
            // What the action gave, which is there, since a step after the save runs once it has succeeded.
            const key: string = created.key
            // @ts-expect-error A key the action's result lacks.
            void created.id
            // @ts-expect-error The name sent is words, and no number.
            const length: number = sent.name
            return key === '' || length === 0 ? 'Nøkkelen er tom' : undefined
        }}
    />
    {/* @ts-expect-error A step refuses with a message, and gives nothing else. */}
    <Step beforeSave={() => true} />
    {/* @ts-expect-error A step before the save is given the values sent, and not what the action gave. */}
    <Step beforeSave={(created: { key: string }) => created.key} />
</>)

const noteContract = defineSubContract('actionTestNote', { update: { data: z.object({ text: z.string() }) } })

export const NoteSubmitter = Submitter.fromContract({ entry: noteContract.update }, ({ Result, Step }) => <>
    <Result>
        {note => {
            // @ts-expect-error This entry does not say what its operation returns, so the sub-submitter's is unknown.
            void note.text
            return null
        }}
    </Result>
    <Step
        afterSave={(note, sent) => {
            // @ts-expect-error This entry does not say what its operation returns, so the step is given unknown.
            void note.text
            const text: string = sent.text
            return text === '' ? 'Notatet er tomt' : undefined
        }}
    />
</>)
