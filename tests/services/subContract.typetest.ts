import { Session } from '@/auth/session/Session'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { Action } from '@/services/actionTypes'
import type { EntryAuthorizerData } from '@/services/serviceContract'
import type { TransactionFlag } from '@/services/serviceOperation'
import type { Prisma, PrismaClient } from '@/prisma-generated-pn-client'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Equal<Left, Right> =
    (<Probe>() => Probe extends Left ? 1 : 2) extends (<Probe>() => Probe extends Right ? 1 : 2) ? true : false

function expectTrue<Check extends true>(): Check | void {}

const partId = z.object({ partId: z.number() })
const text = z.object({ text: z.string() })
const ownerId = z.object({ ownerId: z.number() })
const permitted = Require.permission('OMEGAQUOTES_USE')
const ownedByUser = Require.userId().permission('OMEGAQUOTES_USE')

// The sub-contract: what each sub-operation takes, and no authorizer.

const partContract = defineSubContract('part', {
    update: { params: partId, data: text },
    destroy: { params: partId },
    // The schemas of update, so only the key tells the two apart.
    updateTwin: { params: partId, data: text },
})

defineSubContract('withAuthorizer', {
    withAuthorizer: {
        params: partId,
        // @ts-expect-error A sub-entry has no authorizer. The owner gives it.
        authorizer: permitted,
    },
})

const partOperations = {
    update: defineSubOperation(partContract.update, {
        read: false,
        operation: ({ params, data }) => `${params.partId} ${data.text}`,
    }),
    destroy: defineSubOperation(partContract.destroy, { read: true, operation: ({ params }) => params.partId }),
    updateTwin: defineSubOperation(partContract.updateTwin, { read: false, operation: ({ params }) => params.partId }),
}

// The owner's contract: an entry implemented, with the owner's authorizer and implementation params.

const ownerContract = defineContract('owner', {
    rename: { params: ownerId, data: text, authorizer: permitted },
    // The schemas of the sub-entry update, written by hand.
    plainTwin: { params: partId, data: text, authorizer: permitted },
    updatePart: partContract.update.implement({ implementationParams: ownerId, authorizer: ownedByUser }),
    // The same sub-entry, implementation params and authorizer: a second part of the owner.
    updateOtherPart: partContract.update.implement({ implementationParams: ownerId, authorizer: ownedByUser }),
    destroyPart: partContract.destroy.implement({ authorizer: permitted }),
    updateTwin: partContract.updateTwin.implement({ implementationParams: ownerId, authorizer: ownedByUser }),
})

defineContract('handwritten', {
    handwritten: {
        params: partId,
        // @ts-expect-error Only the implementation of a sub-entry has implementation params.
        implementationParams: ownerId,
        authorizer: permitted,
    },
})

// The owner's operations, made from its entries. authorizerData is given the implementation params.

const ownerOperations = {
    updatePart: partOperations.update.implement(ownerContract.updatePart, {
        authorizerData: ({ implementationParams }) => ({ userId: implementationParams.ownerId }),
        ownershipCheck: ({ params, implementationParams }) => params.partId === implementationParams.ownerId,
    }),
    updateOtherPart: partOperations.update.implement(ownerContract.updateOtherPart, {
        authorizerData: ({ implementationParams }) => ({ userId: implementationParams.ownerId }),
        ownershipCheck: () => true,
    }),
    destroyPart: partOperations.destroy.implement(ownerContract.destroyPart, {
        ownershipCheck: ({ params }) => params.partId > 0,
    }),
}

// A missing or wrong authorizerData, as for a plain operation.

// @ts-expect-error The authorizer needs a user id, so authorizerData cannot be left out.
partOperations.update.implement(ownerContract.updatePart, { ownershipCheck: () => true })

partOperations.update.implement(ownerContract.updatePart, {
    // @ts-expect-error The user id is a number.
    authorizerData: ({ implementationParams }) => ({ userId: String(implementationParams.ownerId) }),
    ownershipCheck: () => true,
})

partOperations.destroy.implement(ownerContract.destroyPart, {
    // @ts-expect-error The authorizer needs no data, so there is nothing to give it.
    authorizerData: () => ({ userId: 1 }),
    ownershipCheck: () => true,
})

partOperations.destroy.implement(ownerContract.destroyPart, {
    // @ts-expect-error The authorizer is the entry's, so the implementation takes none.
    authorizer: () => permitted,
    ownershipCheck: () => true,
})

// afterRun is handed what the body gives, and only an implementation of what is no read takes one.

partOperations.update.implement(ownerContract.updatePart, {
    authorizerData: ({ implementationParams }) => ({ userId: implementationParams.ownerId }),
    ownershipCheck: () => true,
    afterRun: ({ params, data, implementationParams }, result) => {
        expectTrue<Equal<typeof result, string>>()
        void [params.partId, data.text, implementationParams.ownerId, result]
    },
})
partOperations.destroy.implement(ownerContract.destroyPart, {
    ownershipCheck: () => true,
    // @ts-expect-error A read has no effect, and a cache may answer it without running anything.
    afterRun: () => {},
})
defineSubOperation(partContract.destroy, {
    read: Boolean(partContract),
    operation: ({ params }) => params.partId,
}).implement(ownerContract.destroyPart, {
    ownershipCheck: () => true,
    // @ts-expect-error What may be a read is refused one as a read is.
    afterRun: () => {},
})
defineOperation(ownerContract.rename, {
    read: false,
    operation: () => null,
    // @ts-expect-error A plain operation does all of its work in its body.
    afterRun: () => {},
})

// A wrong implementationParams.

partOperations.destroy.implement(ownerContract.destroyPart, {
    // @ts-expect-error An entry without implementation params gives its implementation none.
    ownershipCheck: ({ implementationParams }) => Boolean(implementationParams),
})

// @ts-expect-error The operation takes the implementation params its entry declares.
void ownerOperations.updatePart({ params: { partId: 1 }, data: { text: '' }, session: Session.empty() })

// An entry is implemented by the sub-operation it was implemented from, and by no other.

// @ts-expect-error Implemented from another sub-entry, whose schemas differ.
partOperations.destroy.implement(ownerContract.updatePart, { ownershipCheck: () => true })

partOperations.update.implement(
    // @ts-expect-error Implemented from another sub-entry, whose schemas are the same.
    ownerContract.updateTwin,
    { authorizerData: ({ implementationParams }) => ({ userId: implementationParams.ownerId }), ownershipCheck: () => true },
)

// @ts-expect-error A plain entry implements nothing, also one with the schemas of the sub-entry.
partOperations.update.implement(ownerContract.plainTwin, { ownershipCheck: () => true })

const otherPartContract = defineSubContract('otherPart', { destroy: { params: partId } })
const otherSubContractOwner = defineContract('otherSubContractOwner', {
    destroyPart: otherPartContract.destroy.implement({ authorizer: permitted }),
})

// @ts-expect-error Implemented from another sub-contract's entry of the same key and schemas.
partOperations.destroy.implement(otherSubContractOwner.destroyPart, { ownershipCheck: () => true })

const lookalikePartContract = defineSubContract('lookalikePart', {
    update: { params: partId, data: text },
    destroy: { params: partId },
    updateTwin: { params: partId, data: text },
})
const lookalikeOwner = defineContract('lookalikeOwner', {
    destroyPart: lookalikePartContract.destroy.implement({ authorizer: permitted }),
})

// @ts-expect-error Implemented from another sub-contract whose entries are the very same.
partOperations.destroy.implement(lookalikeOwner.destroyPart, { ownershipCheck: () => true })

declare const nameOfNoLiteral: string
// @ts-expect-error A name that is not a literal would let any sub-contract of the same entries pass for this one.
defineSubContract(nameOfNoLiteral, { destroy: { params: partId } })

// A name that is a union, a pattern or never tells its sub-contract apart all the same, both ways.

const partEntries = {
    update: { params: partId, data: text },
    destroy: { params: partId },
    updateTwin: { params: partId, data: text },
}
declare const eitherPartName: 'part' | 'lookalikePart'
declare const partPatternName: `part${string}`
declare const noPartName: never
const eitherPart = defineSubContract(eitherPartName, partEntries)
const patternPart = defineSubContract(partPatternName, partEntries)
const unnamedPart = defineSubContract(noPartName, partEntries)
const eitherPartOwner = defineContract('eitherPartOwner', {
    destroyPart: eitherPart.destroy.implement({ authorizer: permitted }),
})
const patternPartOwner = defineContract('patternPartOwner', {
    destroyPart: patternPart.destroy.implement({ authorizer: permitted }),
})
const unnamedPartOwner = defineContract('unnamedPartOwner', {
    destroyPart: unnamedPart.destroy.implement({ authorizer: permitted }),
})
const noCheck = { ownershipCheck: () => true }

// @ts-expect-error Implemented from a sub-contract named by a union that holds this name.
partOperations.destroy.implement(eitherPartOwner.destroyPart, noCheck)
// @ts-expect-error Implemented from a sub-contract named by one of the union's names.
defineSubOperation(eitherPart.destroy, { read: true, operation: () => null }).implement(ownerContract.destroyPart, noCheck)
// @ts-expect-error Implemented from a sub-contract named by a pattern that takes this name.
partOperations.destroy.implement(patternPartOwner.destroyPart, noCheck)
// @ts-expect-error Implemented from a sub-contract named by a name the pattern takes.
defineSubOperation(patternPart.destroy, { read: true, operation: () => null }).implement(ownerContract.destroyPart, noCheck)
// @ts-expect-error Implemented from a sub-contract named never.
partOperations.destroy.implement(unnamedPartOwner.destroyPart, noCheck)
// @ts-expect-error Implemented from a named sub-contract, where one named never is expected.
defineSubOperation(unnamedPart.destroy, { read: true, operation: () => null }).implement(ownerContract.destroyPart, noCheck)

defineContract('ownershipChecked', {
    destroyPart: {
        ...partContract.destroy.implement({ authorizer: permitted }),
        // @ts-expect-error An implemented entry has no ownership check.
        ownershipCheck: () => true,
    },
})

// @ts-expect-error An implemented entry is no plain operation's, which would run without an ownership check.
defineOperation(ownerContract.destroyPart, { read: true, operation: () => null })

// A sub-operation whose body reads a filter is implemented by an owner whose authorizer hands that filter.

type PartFilter = { partId: number }
const partsSeen = Require.permission('OMEGAQUOTES_USE').or().filter((): PartFilter => ({ partId: 1 }))
const otherPartsSeen = Require.filter(() => ({ name: 'part' }))
const filteredContract = defineSubContract('filtered', { read: { params: partId } })
const filteredOwner = defineContract('filteredOwner', {
    read: filteredContract.read.implement({ authorizer: partsSeen }),
    readUnfiltered: filteredContract.read.implement({ authorizer: permitted }),
    readOtherwiseFiltered: filteredContract.read.implement({ authorizer: otherPartsSeen }),
})
const filteredRead = defineSubOperation(filteredContract.read, {
    read: true,
    operation: ({ params }, prismaWhereFilter: PartFilter | undefined) => prismaWhereFilter?.partId ?? params.partId,
})

filteredRead.implement(filteredOwner.read, { ownershipCheck: () => true })
// @ts-expect-error The authorizer hands no filter, so the body would read every part.
filteredRead.implement(filteredOwner.readUnfiltered, { ownershipCheck: () => true })
// @ts-expect-error The authorizer hands a filter of another shape than the body reads.
filteredRead.implement(filteredOwner.readOtherwiseFiltered, { ownershipCheck: () => true })

// A body that finds its row through the owner reads the owner's implementation params, which it declares.

const ownedContract = defineSubContract('owned', { read: {} })
const ownerName = z.object({ name: z.string() })
const ownedOwner = defineContract('ownedOwner', {
    read: ownedContract.read.implement({ implementationParams: ownerId, authorizer: permitted }),
    readByName: ownedContract.read.implement({ implementationParams: ownerName, authorizer: permitted }),
    readOfNoParams: ownedContract.read.implement({ authorizer: permitted }),
})
const ownedRead = defineSubOperation(ownedContract.read, {
    read: true,
    implementationParams: ownerId,
    operation: ({ implementationParams }) => implementationParams.ownerId,
})
const readOwned = ownedRead.implement(ownedOwner.read, noCheck)
expectTrue<Equal<Awaited<ReturnType<typeof readOwned>>, number>>()
void readOwned({ implementationParams: { ownerId: 1 }, session: Session.empty() })

// @ts-expect-error The owner's implementation params are of another schema than the body reads.
ownedRead.implement(ownedOwner.readByName, noCheck)
// @ts-expect-error The owner has no implementation params to hand the body.
ownedRead.implement(ownedOwner.readOfNoParams, noCheck)
// @ts-expect-error Nor does an internal call.
void ownedRead.internalCall({})

defineSubOperation(ownedContract.read, {
    read: true,
    // @ts-expect-error A body that declares none is handed no implementation params.
    operation: ({ implementationParams }) => Boolean(implementationParams),
})

// A sub-operation that opens its own transaction is called with `internalCall` alone, and never inside one.

const destroyOpening = defineSubOperation(partContract.destroy, {
    read: false,
    transaction: 'OPENS',
    operation: ({ prisma }) => {
        const client: PrismaClient = prisma
        return client.$transaction(tx => tx.user.count())
    },
})
declare const rootClient: PrismaClient
declare const transactionClient: Prisma.TransactionClient
void destroyOpening.internalCall({ prisma: rootClient, params: { partId: 1 } })
// @ts-expect-error It is not called inside a transaction.
void destroyOpening.internalCall({ prisma: transactionClient, params: { partId: 1 } })
// @ts-expect-error It has no `implement`, since an owner's operation may be called inside a transaction.
void destroyOpening.implement
defineSubOperation(partContract.destroy, { read: false, transaction: 'RUNS_IN', operation: ({ params }) => params.partId })
    .implement(ownerContract.destroyPart, noCheck)

// A flag that may be `'OPENS'` is held as one that is.

declare const someFlag: TransactionFlag
const destroyPerhapsOpening = defineSubOperation(partContract.destroy, {
    read: false,
    transaction: someFlag,
    operation: ({ params }) => params.partId,
})
// @ts-expect-error It may open a transaction, so it is not called inside one.
void destroyPerhapsOpening.internalCall({ prisma: transactionClient, params: { partId: 1 } })
// @ts-expect-error It may open a transaction, so it has no `implement`.
void destroyPerhapsOpening.implement

// The actions and the capabilities. With implementation params they come first.

const ownerActions = {
    rename: makeAction(defineOperation(ownerContract.rename, { read: false, operation: () => null })),
    updatePart: makeAction(ownerOperations.updatePart),
    updateOtherPart: makeAction(ownerOperations.updateOtherPart),
    destroyPart: makeAction(ownerOperations.destroyPart),
}

void ownerActions.updatePart({ implementationParams: { ownerId: 1 } }, { params: { partId: 1 } }, { data: { text: '' } })
void ownerActions.destroyPart({ params: { partId: 1 } })
// @ts-expect-error The implementation params are the entry's.
void ownerActions.updatePart({ implementationParams: { ownerId: 'one' } }, { params: { partId: 1 } }, { data: { text: '' } })

const ownerCapabilities = defineCapabilities(ownerContract, {
    rename: ownerActions.rename,
    updatePart: ownerActions.updatePart,
    destroyPart: ownerActions.destroyPart,
})
void ownerCapabilities.updatePart.action(
    { implementationParams: { ownerId: 1 } }, { params: { partId: 1 } }, { data: { text: '' } }
)

defineCapabilities(ownerContract, {
    // @ts-expect-error Made from another entry, which implements the same sub-entry with the same authorizer.
    updatePart: ownerActions.updateOtherPart,
})

defineCapabilities(ownerContract, {
    // @ts-expect-error An implemented operation's action under the key of a plain entry.
    rename: ownerActions.updatePart,
})

// Another owner with the same entry under the same key. Its operation is made from the same
// sub-operation, and compiles, since a sub-operation knows no owner: its action is what is refused.
const secondOwnerContract = defineContract('secondOwner', {
    destroyPart: partContract.destroy.implement({ authorizer: permitted }),
    oneMore: { authorizer: permitted },
})
const secondOwnerDestroyPart = partOperations.destroy.implement(secondOwnerContract.destroyPart, {
    ownershipCheck: () => true,
})

defineCapabilities(ownerContract, {
    // @ts-expect-error Made from another owner's entry.
    destroyPart: makeAction(secondOwnerDestroyPart),
})

// An action that takes only implementation params takes them under the key the action reads them by.
declare const ownedOnly: Action<string, typeof ownerId, undefined, undefined>
void ownedOnly({ implementationParams: { ownerId: 1 } })

// An authorizer with a check of its own written inside `implement` keeps its data type, so it needs none.
const inline = defineContract('inline', {
    destroyPart: partContract.destroy.implement({ authorizer: Require.filter(() => ({ id: 1 })) }),
})
expectTrue<Equal<EntryAuthorizerData<typeof inline.destroyPart.authorizer>, EntryAuthorizerData<typeof Require>>>()
partOperations.destroy.implement(inline.destroyPart, { ownershipCheck: () => true })

// A sub-contract may hold another sub-contract's entry on a key, which keeps that sub-contract's mark.

const holderContract = defineSubContract('holder', {
    // The schemas of the part's update, so only the mark tells the two apart.
    rename: { params: partId, data: text },
    part: partContract.update,
})
const holderOwner = defineContract('holderOwner', {
    holder: holderContract.implement({
        implementationParams: ownerId,
        authorizers: { rename: ownedByUser, part: ownedByUser },
    }),
})
const holderPartCheck = {
    authorizerData: ({ implementationParams }: { implementationParams: { ownerId: number } }) => ({
        userId: implementationParams.ownerId,
    }),
    ownershipCheck: () => true,
}

// Taken where the held sub-contract's own entry is.
partOperations.update.implement(holderOwner.holder.part, holderPartCheck)

// @ts-expect-error The held entry is the part's update, and implements its destroy no more than an update does.
partOperations.destroy.implement(holderOwner.holder.part, noCheck)
const holderWithoutData = holderContract.implement({ authorizers: { rename: permitted, part: permitted } })
// @ts-expect-error The holder's own entry implements none of the part's, though its schemas are the update's.
partOperations.update.implement(holderWithoutData.rename, noCheck)
