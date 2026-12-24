import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { ActionReturn } from '@/services/actionTypes'
import type { Prisma, PrismaClient } from '@/prisma-generated-pn-client'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Equal<Left, Right> =
    (<Probe>() => Probe extends Left ? 1 : 2) extends (<Probe>() => Probe extends Right ? 1 : 2) ? true : false

function expectTrue<Check extends true>(): Check | void {}

const id = z.object({ id: z.number() })
const name = z.object({ name: z.string() })
const anyone = Require.nothing()

// The four shapes of an entry, their operations and their actions.

const shapes = defineContract('shapes', {
    both: { params: id, data: name, authorizer: anyone },
    onlyParams: { params: id, authorizer: anyone },
    onlyData: { data: name, authorizer: anyone },
    neither: { authorizer: anyone },
    // The same schemas and the same authorizer as onlyParams, so only the key tells the two apart.
    twin: { params: id, authorizer: anyone },
})

const shapeOperations = {
    both: defineOperation(shapes.both, { read: false, operation: ({ params, data }) => `${params.id} ${data.name}` }),
    onlyParams: defineOperation(shapes.onlyParams, { read: true, operation: ({ params }) => params.id }),
    onlyData: defineOperation(shapes.onlyData, { read: false, operation: ({ data }) => data.name }),
    neither: defineOperation(shapes.neither, { read: true, operation: () => true }),
    twin: defineOperation(shapes.twin, { read: true, operation: ({ params }) => params.id }),
}

const shapeActions = {
    both: makeAction(shapeOperations.both),
    onlyParams: makeAction(shapeOperations.onlyParams),
    onlyData: makeAction(shapeOperations.onlyData),
    neither: makeAction(shapeOperations.neither),
    twin: makeAction(shapeOperations.twin),
}

void shapeOperations.both({ params: { id: 1 }, data: { name: 'a' }, session: Session.empty() })
void shapeOperations.neither({ session: Session.empty() })
// @ts-expect-error The operation takes the data its entry declares.
void shapeOperations.both({ params: { id: 1 }, session: Session.empty() })

defineOperation(shapes.onlyParams, {
    read: true,
    // @ts-expect-error An entry with no data schema gives its operation no data.
    operation: ({ data }) => String(data),
})

void shapeActions.both({ params: { id: 1 } }, { data: { name: 'a' } })
void shapeActions.onlyParams({ params: { id: 1 } })
void shapeActions.onlyData({ data: { name: 'a' } })
void shapeActions.neither()
// @ts-expect-error The action takes the params its entry declares.
void shapeActions.onlyParams({ params: { id: 'one' } })
// @ts-expect-error An entry with no schemas gives an action with no arguments.
void shapeActions.neither({ params: { id: 1 } })

expectTrue<Equal<Awaited<ReturnType<typeof shapeActions.both>>, ActionReturn<string>>>()
expectTrue<Equal<Awaited<ReturnType<typeof shapeActions.neither>>, ActionReturn<boolean>>>()

defineContract('misspelt', {
    misspelt: {
        // @ts-expect-error An entry has params, data and authorizer, and nothing else.
        parms: id,
        authorizer: anyone,
    },
})

// The transaction flag: an operation that opens a transaction gets the root client.

const opensTransaction = defineOperation(shapes.neither, {
    read: false,
    transaction: 'OPENS',
    operation: ({ prisma }) => {
        const client: PrismaClient = prisma
        return client.$transaction(tx => tx.user.count())
    },
})

defineOperation(shapes.neither, {
    read: true,
    operation: ({ prisma }) => {
        // @ts-expect-error Without OPENS the client may be a transaction's.
        const client: PrismaClient = prisma
        return client
    },
})

declare const transactionClient: Prisma.TransactionClient
// @ts-expect-error An operation that opens a transaction is not called inside one.
void opensTransaction({ prisma: transactionClient, session: Session.empty() })

// The join: an action sits under the key of the entry it was made from.

const shapeCapabilities = defineCapabilities(shapes, {
    both: shapeActions.both,
    onlyParams: shapeActions.onlyParams,
})

void shapeCapabilities.both.action({ params: { id: 1 } }, { data: { name: 'a' } })
expectTrue<Equal<keyof typeof shapeCapabilities, 'both' | 'onlyParams' | 'onlyData' | 'neither' | 'twin'>>()
expectTrue<Equal<typeof shapeCapabilities.twin.action, undefined>>()

defineCapabilities(shapes, {
    // @ts-expect-error Made from another entry, whose schemas differ.
    both: shapeActions.onlyData,
})

defineCapabilities(shapes, {
    // @ts-expect-error Made from another entry, whose schemas and authorizer are the same.
    onlyParams: shapeActions.twin,
})

defineCapabilities(shapes, {
    // @ts-expect-error A key the contract lacks.
    missing: shapeActions.both,
})

const otherContract = defineContract('other', {
    onlyParams: { params: id, authorizer: anyone },
    both: { params: id, authorizer: anyone },
})
const otherActions = {
    onlyParams: makeAction(defineOperation(otherContract.onlyParams, { read: true, operation: ({ params }) => params.id })),
    both: makeAction(defineOperation(otherContract.both, { read: true, operation: ({ params }) => params.id })),
}

defineCapabilities(shapes, {
    // @ts-expect-error Made from another contract. This entry is the same there, and its other entries differ.
    onlyParams: otherActions.onlyParams,
})

defineCapabilities(shapes, {
    // @ts-expect-error Made from another contract's entry of the same key, which takes less.
    both: otherActions.both,
})

// The same five entries and one more, so only the contract being invariant in the mark refuses it.
const widerContract = defineContract('wider', {
    both: { params: id, data: name, authorizer: anyone },
    onlyParams: { params: id, authorizer: anyone },
    onlyData: { data: name, authorizer: anyone },
    neither: { authorizer: anyone },
    twin: { params: id, authorizer: anyone },
    oneMore: { authorizer: anyone },
})

defineCapabilities(shapes, {
    // @ts-expect-error Made from a contract with one entry more.
    onlyParams: makeAction(defineOperation(widerContract.onlyParams, { read: true, operation: ({ params }) => params.id })),
})

// Two contracts of the very same entries, since a permission's name is not in an authorizer's type, told apart by their
// names.

const quotes = defineContract('quotes', { destroy: { params: id, authorizer: Require.permission('OMEGAQUOTES_USE') } })
const apiKeys = defineContract('apiKeys', { destroy: { params: id, authorizer: Require.permission('APIKEY_ADMIN') } })
const quoteActions = {
    destroy: makeAction(defineOperation(quotes.destroy, { read: false, operation: ({ params }) => params.id })),
}
const apiKeyActions = {
    destroy: makeAction(defineOperation(apiKeys.destroy, { read: false, operation: ({ params }) => params.id })),
}
const quoteCapabilities = defineCapabilities(quotes, quoteActions)
const apiKeyCapabilities = defineCapabilities(apiKeys, apiKeyActions)

defineCapabilities(quotes, {
    // @ts-expect-error The action of another contract of the very same entries.
    destroy: apiKeyActions.destroy,
})

declare function showQuoteDestroy(capability: typeof quoteCapabilities.destroy): void
showQuoteDestroy(quoteCapabilities.destroy)
// @ts-expect-error The capability of another contract of the very same entries.
showQuoteDestroy(apiKeyCapabilities.destroy)

declare const nameOfNoLiteral: string
// @ts-expect-error A name that is not a literal would let any contract of the same entries pass for this one.
defineContract(nameOfNoLiteral, { destroy: { params: id, authorizer: anyone } })

// A name that is a union, a pattern or never tells its contract apart all the same, both ways.

const quoteEntries = { destroy: { params: id, authorizer: Require.permission('OMEGAQUOTES_USE') } }
declare const eitherName: 'quotes' | 'apiKeys'
declare const patternName: `quote${string}`
declare const noName: never
const either = defineContract(eitherName, quoteEntries)
const pattern = defineContract(patternName, quoteEntries)
const unnamed = defineContract(noName, quoteEntries)
const eitherAction = makeAction(defineOperation(either.destroy, { read: true, operation: ({ params }) => params.id }))
const patternAction = makeAction(defineOperation(pattern.destroy, { read: true, operation: ({ params }) => params.id }))
const unnamedAction = makeAction(defineOperation(unnamed.destroy, { read: true, operation: ({ params }) => params.id }))

// @ts-expect-error The action of a contract named by one of the union's names.
defineCapabilities(either, { destroy: quoteActions.destroy })
// @ts-expect-error The action of a contract named by a union that holds this name.
defineCapabilities(quotes, { destroy: eitherAction })
// @ts-expect-error The action of a contract named by a name the pattern takes.
defineCapabilities(pattern, { destroy: quoteActions.destroy })
// @ts-expect-error The action of a contract named by a pattern that takes this name.
defineCapabilities(quotes, { destroy: patternAction })
// @ts-expect-error The action of a named contract, where one named never is expected.
defineCapabilities(unnamed, { destroy: quoteActions.destroy })
// @ts-expect-error The action of a contract named never.
defineCapabilities(quotes, { destroy: unnamedAction })

// authorizerData: what the entry's authorizer still needs, and only when it needs something.

const authorizers = defineContract('authorizers', {
    ownedByUser: { params: id, authorizer: Require.userId().permission('OMEGAQUOTES_USE') },
    needsNoData: { params: id, authorizer: Require.permission('OMEGAQUOTES_USE') },
    filtered: { authorizer: Require.filter(() => ({ id: 1 })) },
})

defineOperation(authorizers.ownedByUser, {
    read: true,
    authorizerData: ({ params }) => ({ userId: params.id }),
    operation: () => null,
})

// The data may be read from the database, and may hold more than the authorizer needs.
defineOperation(authorizers.ownedByUser, {
    read: true,
    authorizerData: async ({ params, prisma }) => {
        const user = await prisma.user.findUniqueOrThrow({ where: { id: params.id }, select: { id: true, username: true } })
        return { userId: user.id, username: user.username }
    },
    operation: () => null,
})

// @ts-expect-error The authorizer needs a user id, so authorizerData cannot be left out.
defineOperation(authorizers.ownedByUser, { read: true, operation: () => null })

defineOperation(authorizers.ownedByUser, {
    read: true,
    // @ts-expect-error The user id is a number.
    authorizerData: ({ params }) => ({ userId: String(params.id) }),
    operation: () => null,
})

defineOperation(authorizers.ownedByUser, {
    read: true,
    // @ts-expect-error Not the data the authorizer needs.
    authorizerData: () => ({ groupId: 1 }),
    operation: () => null,
})

defineOperation(authorizers.ownedByUser, {
    read: true,
    // @ts-expect-error The session is never the operation's to give.
    authorizerData: ({ params }) => ({ userId: params.id, session: Session.empty() }),
    operation: () => null,
})

defineOperation(authorizers.needsNoData, {
    read: true,
    // @ts-expect-error The authorizer needs no data, so there is nothing to give it.
    authorizerData: () => ({ userId: 1 }),
    operation: () => null,
})

// An authorizer's filter reaches its operation as the second argument.
defineOperation(authorizers.filtered, {
    read: true,
    operation: ({ prisma }, prismaWhereFilter) => {
        expectTrue<Equal<typeof prismaWhereFilter, { id: number } | undefined>>()
        return prisma.user.count({ where: prismaWhereFilter })
    },
})
