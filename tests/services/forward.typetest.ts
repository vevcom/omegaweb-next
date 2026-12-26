import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineForward, defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { makeAction } from '@/lib/capabilities/makeAction'
import { z } from 'zod'
import type { Prisma } from '@/prisma-generated-pn-client'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Equal<Left, Right> =
    (<Probe>() => Probe extends Left ? 1 : 2) extends (<Probe>() => Probe extends Right ? 1 : 2) ? true : false

function expectTrue<Check extends true>(): Check | void {}

const id = z.object({ id: z.number() })

const partContract = defineSubContract('forwardTypesPart', { read: {}, write: {} })

const contract = defineContract('forwardTypes', {
    all: { authorizer: Require.nothing() },
    other: { authorizer: Require.nothing() },
    one: { params: id, authorizer: Require.nothing() },
    writes: { authorizer: Require.nothing() },
    update: { data: id, authorizer: Require.nothing() },
    ofUser: { params: id, authorizer: Require.userId() },
    filtered: { authorizer: Require.filter(() => ({ id: 1 })) },
    partRead: partContract.read.implement({ authorizer: Require.nothing() }),
    partWrite: partContract.write.implement({ authorizer: Require.nothing() }),
})

const all = defineOperation(contract.other, { read: true, operation: () => 'all' })
const one = defineOperation(contract.one, { read: true, operation: ({ params }) => params.id })
const writes = defineOperation(contract.writes, { read: false, operation: () => 'written' })
const ownershipCheck = () => true
const partRead = defineSubOperation(partContract.read, { read: true, operation: () => 'part' })
    .implement(contract.partRead, { ownershipCheck })
const partWrite = defineSubOperation(partContract.write, { read: false, operation: () => 'part' })
    .implement(contract.partWrite, { ownershipCheck })

// A forward enters reads, an owner's and other forwards too, and nothing that says it is no read.

const forward = defineForward(contract.all, {
    forward: async ({ enter, mayEnter }) => {
        expectTrue<Equal<Awaited<ReturnType<typeof mayEnter>>, boolean>>()
        await enter(partRead, {})
        await mayEnter(partRead)

        // @ts-expect-error It writes.
        await enter(writes, {})
        // @ts-expect-error And is not asked of either.
        await mayEnter(writes)
        // @ts-expect-error Nor is an owner's operation that writes.
        await enter(partWrite, {})

        const text: string = await enter(all, {})
        const number: number = await enter(one, { params: { id: 1 } })
        return { text, number }
    },
})
defineForward(contract.all, { forward: ({ enter }) => enter(forward, {}) })

// What it enters is called with its arguments, and for nobody else.

defineForward(contract.all, {
    forward: async ({ enter, mayEnter }) => {
        // @ts-expect-error The read takes params.
        await enter(one, {})
        // @ts-expect-error Of its schema.
        await enter(one, { params: { id: 'one' } })
        // @ts-expect-error No session is said.
        await enter(all, { session: Session.empty() })
        const madeBefore = { session: Session.empty() }
        // @ts-expect-error Nor in an object made before the call.
        await enter(all, madeBefore)
        // @ts-expect-error A read that takes params is not asked whom it lets in.
        await mayEnter(one)
    },
})

// Nor with a client: what it enters inherits the client of the call the forward was entered by.

declare const client: Prisma.TransactionClient
const withClient = { params: { id: 1 }, prisma: client }
// @ts-expect-error No client is said, nor in an object made before the call.
defineForward(contract.all, { forward: ({ enter }) => enter(one, withClient) })

// It is handed nothing of who asks, and no client.

// @ts-expect-error No caller.
defineForward(contract.all, { forward: ({ caller }) => void caller })
// @ts-expect-error No session.
defineForward(contract.all, { forward: ({ session }) => void session })
// @ts-expect-error No client.
defineForward(contract.all, { forward: ({ prisma }) => void prisma })
// @ts-expect-error And no params where its entry has none.
defineForward(contract.all, { forward: ({ params }) => void params })

// Its entry takes no data, and has an authorizer that needs none and hands no filter.

// @ts-expect-error An entry that takes data writes.
defineForward(contract.update, { forward: () => 'done' })
// @ts-expect-error The authorizer needs the user's id.
defineForward(contract.ofUser, { forward: () => 'done' })
// @ts-expect-error Nothing would read the filter.
defineForward(contract.filtered, { forward: () => 'done' })

// Further checks keep the params of the entry.

defineForward(contract.one, {
    paramsSchema: id.refine(params => params.id > 0),
    forward: ({ params }) => {
        expectTrue<Equal<typeof params, { id: number }>>()
        return params.id
    },
})
// @ts-expect-error Other params are another entry's.
defineForward(contract.one, { paramsSchema: z.object({ name: z.string() }), forward: () => 'done' })

// It carries the mark of its entry, as every operation does.

defineCapabilities({ all: contract.all }, { all: makeAction(forward) })
// @ts-expect-error It is no operation of another entry.
defineCapabilities({ other: contract.other }, { other: makeAction(forward) })
