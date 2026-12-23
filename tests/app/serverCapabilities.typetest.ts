import { Require } from '@/auth/authorizer/Require'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Equal<Left, Right> =
    (<Probe>() => Probe extends Left ? 1 : 2) extends (<Probe>() => Probe extends Right ? 1 : 2) ? true : false

function expectTrue<Check extends true>(): Check | void {}

const id = z.object({ id: z.number() })
const permitted = Require.permission('OMEGAQUOTES_USE')
const operation = () => ({ name: 'name' })

const partContract = defineSubContract('typedServerPart', { read: { params: id } })
const part = partContract.implement({ implementationParams: id, authorizers: { read: permitted } })
const entries = {
    read: { params: id, authorizer: permitted },
    readTwin: { params: id, authorizer: permitted },
    save: { params: id, data: z.object({ text: z.string() }), authorizer: permitted },
}
const contract = defineContract('typedServer', { ...entries, part })
const twinContract = defineContract('typedServerTwin', { ...entries, part })

const partOperation = defineSubOperation(partContract.read, { read: true, operation })
const partOperations = {
    read: partOperation.implement(contract.part.read, { ownershipCheck: () => true }),
    internal: { read: partOperation },
}
const operations = {
    read: defineOperation(contract.read, { read: true, operation }),
    save: defineOperation(contract.save, { read: false, transaction: 'OPENS', operation }),
    part: partOperations,
    internal: { read: partOperation },
}
const capabilities = defineCapabilities(contract, {})
const serverCapabilities = ServerCapabilities.from(capabilities, operations)

// What an operation takes of its caller, and what it answers.

expectTrue<Equal<Awaited<ReturnType<typeof serverCapabilities.read>>, { name: string }>>()

export async function called() {
    await serverCapabilities.read({ params: { id: 1 } })
    await serverCapabilities.save({ params: { id: 1 }, data: { text: 'text' } })
    await serverCapabilities.part.read({ params: { id: 1 }, implementationParams: { id: 1 } })

    // @ts-expect-error The params are the operation's.
    await serverCapabilities.read({ params: { id: '1' } })
    // @ts-expect-error The params are left out.
    await serverCapabilities.read({})
    // @ts-expect-error The implementation params are left out.
    await serverCapabilities.part.read({ params: { id: 1 } })
}

// Nothing of the context is a caller's to give.

export async function calledWithContext() {
    // @ts-expect-error The session is the request's.
    await serverCapabilities.read({ params: { id: 1 }, session: Session.empty() })
    // @ts-expect-error The authorizer always runs.
    await serverCapabilities.read({ params: { id: 1 }, bypassAuth: true })
    // @ts-expect-error The client is the operation's own.
    await serverCapabilities.read({ params: { id: 1 }, prisma })

    // Nor in an object that was made before the call, which is not checked for keys it has too many of.
    const withSession = { params: { id: 1 }, session: Session.empty() }
    // @ts-expect-error The session is the request's.
    await serverCapabilities.read(withSession)
}

// An entry whose operation is not given is not there to call, nor what no capability has.

expectTrue<Equal<keyof typeof serverCapabilities, 'read' | 'save' | 'part'>>()
expectTrue<Equal<keyof typeof serverCapabilities.part, 'read'>>()

// Each operation is held to the mark of its entry.

const readOfTwinContract = defineOperation(twinContract.read, { read: true, operation })
const partOfTwinContract = partOperation.implement(twinContract.part.read, { ownershipCheck: () => true })

// @ts-expect-error The operation of another contract, whose entries are the very same.
ServerCapabilities.from(capabilities, { read: readOfTwinContract })
// @ts-expect-error The operations of a whole other contract.
ServerCapabilities.from(defineCapabilities(twinContract, {}), operations)
// @ts-expect-error The operation of another entry of the contract, whose schemas and authorizer are the same.
ServerCapabilities.from(capabilities, { readTwin: operations.read })
// @ts-expect-error The operation of another contract in a group.
ServerCapabilities.from(capabilities, { part: { read: partOfTwinContract } })
// @ts-expect-error A sub-operation, which has no authorizer.
ServerCapabilities.from(capabilities, { part: { read: partOperation } })
// @ts-expect-error A function that is no operation, such as one that makes an operation for a config.
ServerCapabilities.from(capabilities, { read: () => operations.read })
