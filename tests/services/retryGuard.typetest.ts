import { Require } from '@/auth/authorizer/Require'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { Prisma } from '@/prisma-generated-pn-types'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Equal<Left, Right> =
    (<Probe>() => Probe extends Left ? 1 : 2) extends (<Probe>() => Probe extends Right ? 1 : 2) ? true : false

function expectTrue<Check extends true>(): Check | void {}

const data = z.object({ name: z.string(), count: z.number() })
const given = z.object({
    name: z.string(),
    count: z.number(),
    note: z.string().nullable(),
    lines: z.array(z.object({ id: z.number(), at: z.string() })),
})

const contract = defineContract('retryGuardTypes', {
    create: { data, authorizer: Require.nothing(), retryGuard: true, result: given },
    createWithFile: {
        data: z.object({ file: z.instanceof(File) }),
        authorizer: Require.nothing(),
        retryGuard: true,
        result: given,
    },
    createWithoutData: {
        params: z.object({ id: z.number() }),
        authorizer: Require.nothing(),
        retryGuard: true,
        result: given,
    },
    plain: { data, authorizer: Require.nothing() },
})

defineContract('retryGuardHalfAsked', {
    // @ts-expect-error The guard reads back what it kept with the schema of what the operation gives.
    noResult: { data, authorizer: Require.nothing(), retryGuard: true },
    // @ts-expect-error An entry that does not ask for the guard says nothing new of what its operation gives.
    noGuard: { data, authorizer: Require.nothing(), result: given },
})

const dated = z.object({ at: z.date() })
const leftOut = z.object({ lines: z.array(z.object({ at: z.string().optional() })) })
const counted = z.object({ amount: z.bigint() })
const decimal = z.object({ amount: z.instanceof(Prisma.Decimal) })

defineContract('retryGuardResults', {
    // @ts-expect-error A Date would come back from JSON as a string.
    date: { data, authorizer: Require.nothing(), retryGuard: true, result: dated },
    // @ts-expect-error A key given as undefined is not kept by JSON, also deep in a list.
    undefined: { data, authorizer: Require.nothing(), retryGuard: true, result: leftOut },
    // @ts-expect-error JSON has no bigint.
    bigint: { data, authorizer: Require.nothing(), retryGuard: true, result: counted },
    // @ts-expect-error A Decimal would come back from JSON as a string.
    decimal: { data, authorizer: Require.nothing(), retryGuard: true, result: decimal },
})

// @ts-expect-error A key given as undefined is not kept by JSON, which the owner's guard is held to too.
defineSubContract('retryGuardSubLeftOut', { create: { data } }).create.implement({
    authorizer: Require.nothing(),
    retryGuard: true,
    result: leftOut,
})

const create = defineOperation(contract.create, {
    read: false,
    transaction: 'RUNS_IN',
    operation: ({ data: { name, count } }) => ({ name, count, note: null, lines: [{ id: 1, at: '2026-12-11' }] }),
})
expectTrue<Equal<Awaited<ReturnType<typeof create>>, z.infer<typeof given>>>()

defineOperation(contract.create, {
    read: false,
    transaction: 'RUNS_IN',
    // @ts-expect-error The body gives what the schema says, and a Date is not the string it says.
    operation: ({ data: { name, count } }) => ({ name, count, note: null, lines: [{ id: 1, at: new Date() }] }),
})

defineOperation(
    contract.create,
    // @ts-expect-error The key is kept in the transaction of the act, which only RUNS_IN gives the layer.
    { read: false, transaction: 'OPENS', operation: () => ({ name: '', count: 0, note: null, lines: [] }) },
)

// @ts-expect-error Leaving the flag out is NONE.
defineOperation(contract.create, { read: false, operation: () => ({ name: '', count: 0, note: null, lines: [] }) })

defineOperation(
    contract.createWithFile,
    { read: false, transaction: 'RUNS_IN', operation: () => ({ name: '', count: 0, note: null, lines: [] }) },
)

defineOperation(
    // @ts-expect-error The key travels with the data, so an entry with none is not guarded.
    contract.createWithoutData,
    { read: false, transaction: 'RUNS_IN', operation: () => ({ name: '', count: 0, note: null, lines: [] }) },
)

// An entry that does not ask for it is held to nothing new.
const plain = defineOperation(contract.plain, { read: false, operation: () => new Date() })
expectTrue<Equal<Awaited<ReturnType<typeof plain>>, Date>>()

const capabilities = defineCapabilities(contract, { create: makeAction(create), plain: makeAction(plain) })

const clientCapabilities = ClientCapabilities.from(capabilities)

export const guarded: true = capabilities.create.retryGuard
// A capability of an entry that does not ask for it carries no guard.
expectTrue<Equal<'retryGuard' extends keyof typeof capabilities.plain ? true : false, false>>()

export async function callByHand() {
    await capabilities.create.action({ data: { name: 'a', count: 1 }, retryKey: crypto.randomUUID() })
    await capabilities.plain.action({ data: { name: 'a', count: 1 } })
}

const subContract = defineSubContract('retryGuardSubTypes', { create: { data } })

const ownerId = z.object({ ownerId: z.number() })

const owner = defineContract('retryGuardOwnerTypes', {
    create: subContract.create.implement({ authorizer: Require.nothing(), retryGuard: true, result: given }),
    createUnguarded: subContract.create.implement({ authorizer: Require.nothing() }),
    createNarrowed: subContract.create.implement({
        authorizer: Require.nothing(),
        retryGuard: true,
        result: given.pick({ name: true }),
    }),
    createOfOwner: subContract.create.implement({
        implementationParams: ownerId,
        authorizer: Require.userId(),
        retryGuard: true,
        result: given,
    }),
    createOfOwnerUnguarded: subContract.create.implement({ implementationParams: ownerId, authorizer: Require.userId() }),
})

// @ts-expect-error The guard reads back what it kept with the schema of what the operation gives.
subContract.create.implement({ authorizer: Require.nothing(), retryGuard: true })

const runsIn = defineSubOperation(subContract.create, {
    read: false,
    transaction: 'RUNS_IN',
    operation: ({ data: { name, count } }) => ({ name, count, note: null, lines: [], more: 'dropped' }),
})
defineSubOperation(subContract.create, {
    read: false,
    transaction: 'RUNS_IN',
    beforeTransaction: ({ data: { name } }) => ({ length: name.length }),
    operation: ({ data: { name }, prepared: { length } }) => ({ name, count: length, note: null, lines: [] }),
}).implement(owner.create, { ownershipCheck: () => true })
// @ts-expect-error What is done before a transaction is of an operation that runs in one.
defineSubOperation(subContract.create, { read: false, beforeTransaction: () => 1, operation: ({ prepared }) => prepared })
// @ts-expect-error So is what gives nothing to the body.
defineSubOperation(subContract.create, { read: false, beforeTransaction: () => undefined, operation: () => null })
const runsOnAnyClient = defineSubOperation(subContract.create, {
    read: false,
    operation: ({ data: { name, count } }) => ({ name, count, note: null, lines: [] }),
})

export const ownerCreate = runsIn.implement(owner.create, { ownershipCheck: () => true })
expectTrue<Equal<Awaited<ReturnType<typeof ownerCreate>>, z.infer<typeof given>>>()
export const ownerGuarded: true = ownerCreate.retryGuard
export const ownerNarrowed = runsIn.implement(owner.createNarrowed, { ownershipCheck: () => true })
expectTrue<Equal<Awaited<ReturnType<typeof ownerNarrowed>>, { name: string }>>()
export const ownerUnguarded = runsOnAnyClient.implement(owner.createUnguarded, { ownershipCheck: () => true })
// @ts-expect-error The sub-operation runs on whatever client it is given, so its owner cannot ask for the guard.
export const ownerOnAnyClient = runsOnAnyClient.implement(owner.create, { ownershipCheck: () => true })

const datedSubOperation = defineSubOperation(subContract.create, {
    read: false,
    transaction: 'RUNS_IN',
    operation: () => ({ name: '', count: 0, note: null, lines: [{ id: 1, at: new Date() }] }),
})
// @ts-expect-error The sub-operation gives a Date where the owner's schema says a string.
export const ownerDated = datedSubOperation.implement(owner.create, { ownershipCheck: () => true })

const asUserOne = { authorizerData: () => ({ userId: 1 }), ownershipCheck: () => true }
const ownerCapabilities = defineCapabilities(owner, {
    create: makeAction(ownerCreate),
    createUnguarded: makeAction(ownerUnguarded),
    createOfOwner: makeAction(runsIn.implement(owner.createOfOwner, asUserOne)),
    createOfOwnerUnguarded: makeAction(runsOnAnyClient.implement(owner.createOfOwnerUnguarded, asUserOne)),
})
const ownerClientCapabilities = ClientCapabilities.from(ownerCapabilities)

export function NoUseAction() {
    // @ts-expect-error A guarded act is a submit, which sends the key of its act, and useAction sends none.
    useAction(ClientCapabilities.under(clientCapabilities, 'create'))
    // @ts-expect-error The same of an owner's capability of a guarded entry.
    useAction(ClientCapabilities.under(ownerClientCapabilities, 'create'))
    useAction(ClientCapabilities.under(ownerClientCapabilities, 'createUnguarded'))
    const bound = { implementationParams: { ownerId: 1 }, authorizerData: { userId: 1 } }
    // @ts-expect-error The same of one that is bound, which carries the guard of its entry.
    useAction(ClientCapabilities.bind(ClientCapabilities.under(ownerClientCapabilities, 'createOfOwner'), bound))
    useAction(ClientCapabilities.bind(ClientCapabilities.under(ownerClientCapabilities, 'createOfOwnerUnguarded'), bound))
    return useAction(ClientCapabilities.under(clientCapabilities, 'plain')).authorized
}
