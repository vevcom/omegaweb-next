'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { z } from 'zod'

// An operation of each shape a form can submit, which says what it was given.

/** What the operations and the checks of the owner were given, in the order they were. */
export const received: object[] = []

const params = z.object({ id: z.number() })
// What it makes of a name is not the name, so data that was parsed before it was sent shows.
const data = z.object({ name: z.string().min(1, 'Navnet er tomt').transform(name => `${name}!`) })

const itemContract = defineSubContract('calledTestItem', { rename: { params, data }, remove: { params } })
const itemOperations = {
    rename: defineSubOperation(itemContract.rename, {
        read: false,
        operation: given => void received.push({ operation: { params: given.params, data: given.data } }),
    }),
    remove: defineSubOperation(itemContract.remove, {
        read: false,
        operation: given => void received.push({ operation: { params: given.params } }),
    }),
}

const contract = defineContract('calledTest', {
    create: { data, authorizer: Require.nothing() },
    rename: { params, data, authorizer: Require.nothing() },
    remove: { params, authorizer: Require.nothing() },
    items: itemContract.implement({
        implementationParams: z.object({ ownerId: z.number() }),
        authorizers: { rename: Require.nothing(), remove: Require.nothing() },
    }),
})

export const capabilities = defineCapabilities(contract, {
    create: makeAction(defineOperation(contract.create, {
        read: false,
        operation: given => void received.push({ operation: { data: given.data } }),
    })),
    rename: makeAction(defineOperation(contract.rename, {
        read: false,
        operation: given => void received.push({ operation: { params: given.params, data: given.data } }),
    })),
    remove: makeAction(defineOperation(contract.remove, {
        read: false,
        operation: given => void received.push({ operation: { params: given.params } }),
    })),
    items: {
        rename: makeAction(itemOperations.rename.implement(contract.items.rename, { ownershipCheck: receivedByOwner })),
        remove: makeAction(itemOperations.remove.implement(contract.items.remove, { ownershipCheck: receivedByOwner })),
    },
})

export const clientCapabilities = ClientCapabilities.from(capabilities)

export const CreateSubmitter = Submitter.fromCapability({ capability: capabilities.create }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))
export const RenameSubmitter = Submitter.fromCapability({ capability: capabilities.rename }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))
export const RemoveSubmitter = Submitter.fromCapability({ capability: capabilities.remove })
export const RenameItemSubmitter = Submitter.fromContract({ entry: itemContract.rename }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))
export const RemoveItemSubmitter = Submitter.fromContract({ entry: itemContract.remove })

function receivedByOwner({ params: { id }, implementationParams }: {
    params: { id: number },
    implementationParams: { ownerId: number },
}) {
    received.push({ owner: { params: { id }, implementationParams } })
    return true
}
