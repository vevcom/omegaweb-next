import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { defineForward, defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { Caller, ServiceOperationContext } from '@/services/serviceOperation'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Equal<Left, Right> =
    (<Probe>() => Probe extends Left ? 1 : 2) extends (<Probe>() => Probe extends Right ? 1 : 2) ? true : false

function expectTrue<Check extends true>(): Check | void {}

const id = z.object({ id: z.number() })
const name = z.object({ name: z.string() })

const contract = defineContract('nestedCallTypes', {
    read: { params: id, authorizer: Require.nothing() },
    readAll: { authorizer: Require.nothing() },
    update: { params: id, data: name, authorizer: Require.nothing() },
    destroy: { params: id, authorizer: Require.nothing() },
})

const internalContract = defineSubContract('nestedCallTypesInternal', {
    read: { params: id },
    update: { params: id, data: name },
    destroy: { params: id },
})

const read = defineOperation(contract.read, { read: true, operation: ({ params }) => params.id })

// Every operation says whether it is a read.

// @ts-expect-error An operation that does not say `read` is refused.
defineOperation(contract.readAll, { operation: () => [] })
// @ts-expect-error And so is a sub-operation.
defineSubOperation(internalContract.read, { operation: ({ params }) => params.id })

// @ts-expect-error An entry that takes data is no read.
defineOperation(contract.update, { read: true, operation: ({ params }) => params.id })
// @ts-expect-error An operation that says anything of a transaction is no read.
defineOperation(contract.destroy, { read: true, transaction: 'RUNS_IN', operation: ({ params }) => params.id })
// @ts-expect-error Nor one that opens its own.
defineOperation(contract.destroy, { read: true, transaction: 'OPENS', operation: ({ params }) => params.id })
// @ts-expect-error A sub-entry that takes data is no read.
defineSubOperation(internalContract.update, { read: true, operation: ({ params }) => params.id })
// @ts-expect-error Nor a sub-operation that says anything of a transaction.
defineSubOperation(internalContract.destroy, { read: true, transaction: 'RUNS_IN', operation: ({ params }) => params.id })

defineOperation(contract.destroy, { read: false, operation: ({ params }) => params.id })
defineOperation(contract.destroy, { read: true, transaction: 'NONE', operation: ({ params }) => params.id })
defineOperation(contract.update, { read: false, transaction: 'RUNS_IN', operation: ({ params }) => params.id })

// Only a read says its answer is shared across requests.

defineOperation(contract.readAll, { read: true, shared: true, operation: () => [] })
defineSubOperation(internalContract.read, { read: true, shared: true, operation: ({ params }) => params.id })
// @ts-expect-error An operation that is no read is refused.
defineOperation(contract.destroy, { read: false, shared: true, operation: ({ params }) => params.id })
// @ts-expect-error And so is a sub-operation.
defineSubOperation(internalContract.destroy, { read: false, shared: true, operation: ({ params }) => params.id })
// @ts-expect-error A forward says nothing of it, since its answer is of whom it was entered for.
defineForward(contract.readAll, { shared: true, forward: () => [] })

// A read's body is handed nothing of who asks, so it calls another operation with `internalCall`.

defineOperation(contract.readAll, {
    read: true,
    // @ts-expect-error A read is handed no caller.
    operation: ({ caller }) => void caller,
})
defineSubOperation(internalContract.read, {
    read: true,
    // @ts-expect-error Nor is a sub-operation that is a read.
    operation: ({ caller }) => void caller,
})
defineOperation(contract.readAll, {
    read: true,
    // @ts-expect-error No body is handed the session.
    operation: ({ session }) => void session,
})
defineOperation(contract.readAll, { read: true, operation: () => read.internalCall({ params: { id: 1 } }) })

// The body of what is no read is handed a caller, which it can hand on and cannot open.

defineOperation(contract.destroy, {
    read: false,
    operation: ({ caller, params }) => {
        expectTrue<Equal<typeof caller, Caller>>()
        expectTrue<Equal<keyof Caller extends string ? true : false, false>>()

        // @ts-expect-error It holds no session.
        void caller.session
        // @ts-expect-error Nor a user.
        void caller.user
        // @ts-expect-error It is not a session, so nothing that takes one takes it.
        void read({ params, session: caller })
        // @ts-expect-error A call says a caller or a session, never both.
        void read({ params, caller, session: Session.empty() })
        // @ts-expect-error An internal call is handed no caller.
        void read.internalCall({ params, caller })
        const madeBefore = { params, caller }
        // @ts-expect-error Nor in an object made before the call.
        void read.internalCall(madeBefore)

        return read({ params, caller })
    },
})

defineSubOperation(internalContract.destroy, {
    read: false,
    operation: ({ caller, params }) => {
        expectTrue<Equal<typeof caller, Caller>>()
        return read({ params, caller })
    },
})

// The context holds the client alone, so nothing else is inherited, and a call says whom it is made for.

expectTrue<Equal<keyof ServiceOperationContext, 'prisma'>>()

void read({ params: { id: 1 }, session: Session.empty() })
// @ts-expect-error An entered call says its session.
void read({ params: { id: 1 } })
// @ts-expect-error Nor may the session be one that is perhaps not there.
void read({ params: { id: 1 }, session: undefined })

// Nothing written by hand is a caller.

// @ts-expect-error An empty object is no caller.
void read({ params: { id: 1 }, caller: {} })
// @ts-expect-error Nor is a session.
void read({ params: { id: 1 }, caller: Session.empty() })
// @ts-expect-error Nor true.
void read({ params: { id: 1 }, caller: true })

// Every operation has `internalCall`, which says nothing of who asks.

const destroy = defineSubOperation(internalContract.destroy, { read: false, operation: ({ params }) => params.id })
const owner = defineContract('nestedCallTypesOwner', {
    destroy: internalContract.destroy.implement({ implementationParams: id, authorizer: Require.nothing() }),
})
const destroyOfOwner = destroy.implement(owner.destroy, { ownershipCheck: () => true })

expectTrue<Equal<Awaited<ReturnType<typeof read.internalCall>>, number>>()
void destroy.internalCall({ params: { id: 1 } })
void destroyOfOwner.internalCall({ implementationParams: { id: 1 }, params: { id: 1 } })
// @ts-expect-error An owner's internal call takes the owner's implementation params.
void destroyOfOwner.internalCall({ params: { id: 1 } })
void destroyOfOwner({ implementationParams: { id: 1 }, params: { id: 1 }, session: Session.empty() })
// @ts-expect-error An owner's operation is entered with a session too.
void destroyOfOwner({ implementationParams: { id: 1 }, params: { id: 1 } })
// @ts-expect-error An internal call takes no session.
void read.internalCall({ params: { id: 1 }, session: Session.empty() })
// @ts-expect-error Nor does a sub-operation's.
void destroy.internalCall({ params: { id: 1 }, session: Session.empty() })
const madeBefore = { params: { id: 1 }, session: Session.empty() }
// @ts-expect-error Nor in an object made before the call.
void read.internalCall(madeBefore)
