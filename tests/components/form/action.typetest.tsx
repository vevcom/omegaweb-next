import { Form } from '@/components/Form/Declared/Form'
import useAction from '@/hooks/useAction'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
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
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: ({ data }) => data.direction,
    })),
    count: makeAction(defineOperation(contract.count, { operation: ({ params }) => params.name.length })),
    create: makeAction(defineOperation(contract.create, { operation: ({ data }) => ({ key: data.name }) })),
})

export function Taken() {
    const move = useAction(capabilities.move, { authorizerData: { userId: 1 } })
    const count = useAction(capabilities.count, {})
    const create = useAction(capabilities.create, {})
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
    const move = useAction(capabilities.move, { authorizerData: { userId: 1 } })
    const count = useAction(capabilities.count, {})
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
    // @ts-expect-error The data the rule needs, left out.
    useAction(capabilities.move, {})
    // @ts-expect-error Data for a rule that needs none.
    useAction(capabilities.count, { authorizerData: { userId: 1 } })
    // @ts-expect-error A capability with no action, which only a page decides.
    useAction(capabilities.readAll, {})
    void count.run({ params: { name: 'Vår' } }).then(result => {
        // @ts-expect-error What the action gives is a number, and no string.
        const counted: string | undefined = result.success ? result.data : undefined
        return counted
    })
}

export const {
    Submitter: CreateSubmitter,
    Result: CreateResult,
    Step: CreateStep,
} = Form.Submitter({ capability: capabilities.create })

const noteContract = defineSubContract('actionTestNote', { update: { data: z.object({ text: z.string() }) } })
export const { Submitter: NoteSubSubmitter, Result: NoteResult, Step: NoteStep } = Form.SubSubmitter({
    subContract: noteContract.update,
})

export function ShownKey() {
    return <>
        <CreateResult>
            {created => {
                // What the action gave is typed by the capability, and undefined before a submit has succeeded.
                const key: string | undefined = created?.key
                // @ts-expect-error A key the action's result lacks.
                void created?.id
                // @ts-expect-error It may be undefined, before a submit has succeeded.
                void created.key
                return key
            }}
        </CreateResult>
        <NoteResult>
            {note => {
                // @ts-expect-error This entry does not say what its operation returns, so the sub-submitter's is unknown.
                void note.text
                return null
            }}
        </NoteResult>
    </>
}

export function Steps() {
    return <>
        <CreateStep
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
        <CreateStep beforeSave={() => true} />
        {/* @ts-expect-error A step before the save is given the values sent, and not what the action gave. */}
        <CreateStep beforeSave={(created: { key: string }) => created.key} />
        <NoteStep
            afterSave={(note, sent) => {
                // @ts-expect-error This entry does not say what its operation returns, so the step is given unknown.
                void note.text
                const text: string = sent.text
                return text === '' ? 'Notatet er tomt' : undefined
            }}
        />
    </>
}
