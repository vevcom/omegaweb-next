import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { ServiceError } from '@/services/error'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation, withServiceContext } from '@/services/serviceOperation'
import { beforeEach, describe, expect, jest, test } from '@jest/globals'
import { z } from 'zod'
import type { AnySession } from '@/auth/session/Session'

const mockRequest: { session: AnySession } = { session: Session.empty() }

// A server capability reads the session of the request, which is the test's here. What makes one is imported after
// the mock, since an import at the top is run before it.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))

const id = z.object({ id: z.number() })
const permitted = Require.permission('OMEGAQUOTES_USE')
const permittedSession = Session.fromDefaultPermissions(['OMEGAQUOTES_USE'])

const partContract = defineSubContract('serverCapabilitiesPart', { read: { params: id } })
const contract = defineContract('serverCapabilities', {
    read: { params: id, authorizer: permitted },
    readOpen: { authorizer: Require.nothing() },
    save: { params: id, data: z.object({ text: z.string() }), authorizer: permitted },
    calledByServerCode: { authorizer: permitted },
    part: partContract.implement({
        implementationParams: z.object({ ownerId: z.number() }),
        authorizers: { read: permitted },
    }),
})
const partOperations = {
    read: defineSubOperation(partContract.read, { read: true, operation: ({ params }) => params.id }),
}
const operations = {
    read: defineOperation(contract.read, {
        read: true,
        operation: ({ params }) => {
            if (params.id === 0) throw new ServiceError('NOT FOUND', 'Finnes ikke')
            return { id: params.id }
        },
    }),
    readOpen: defineOperation(contract.readOpen, { read: true, operation: () => 'open' }),
    save: defineOperation(contract.save, { read: false, operation: ({ params, data }) => ({ ...params, ...data }) }),
    part: {
        read: partOperations.read.implement(contract.part.read, {
            ownershipCheck: ({ params, implementationParams }) => params.id === implementationParams.ownerId,
        }),
        internal: partOperations,
    },
    internal: partOperations,
}
const loadingServerCapabilities = import('@/lib/capabilities/ServerCapabilities').then(({ ServerCapabilities }) =>
    ServerCapabilities.from(defineCapabilities(contract, {}), operations)
)

beforeEach(() => {
    mockRequest.session = Session.empty()
})

describe('a server capability', () => {
    test('answers what its operation answers to a session its authorizer lets in', async () => {
        const serverCapabilities = await loadingServerCapabilities
        mockRequest.session = permittedSession

        await expect(serverCapabilities.read({ params: { id: 1 } })).resolves.toEqual({ id: 1 })
    })

    test('throws the refusal of the authorizer to a visitor', async () => {
        const serverCapabilities = await loadingServerCapabilities

        await expect(serverCapabilities.read({ params: { id: 1 } }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
    })

    test('throws the service error of its operation', async () => {
        const serverCapabilities = await loadingServerCapabilities
        mockRequest.session = permittedSession

        await expect(serverCapabilities.read({ params: { id: 0 } })).rejects.toBeInstanceOf(ServiceError)
        await expect(serverCapabilities.read({ params: { id: 0 } })).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
    })

    test('enters with the session of the request, and not with one of the service context', async () => {
        const serverCapabilities = await loadingServerCapabilities

        await expect(withServiceContext(
            { session: permittedSession }, 'NONE', () => serverCapabilities.read({ params: { id: 1 } })
        )).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
    })

    test('hands on nothing of the context a caller slips past the compiler', async () => {
        const serverCapabilities = await loadingServerCapabilities
        const slipped: { params: { id: number } } = Object.assign(
            { params: { id: 1 } }, { bypassAuth: true, session: permittedSession }
        )

        await expect(serverCapabilities.read(slipped)).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
    })

    test('is handed the data', async () => {
        const serverCapabilities = await loadingServerCapabilities
        mockRequest.session = permittedSession

        await expect(serverCapabilities.save({ params: { id: 1 }, data: { text: 'Hei' } }))
            .resolves.toEqual({ id: 1, text: 'Hei' })
    })

    test('in a group is handed the implementation params', async () => {
        const serverCapabilities = await loadingServerCapabilities
        mockRequest.session = permittedSession

        await expect(serverCapabilities.part.read({ params: { id: 1 }, implementationParams: { ownerId: 1 } }))
            .resolves.toBe(1)
        await expect(serverCapabilities.part.read({ params: { id: 1 }, implementationParams: { ownerId: 2 } }))
            .rejects.toBeDefined()
    })
})

test('the entries whose operations are given are forwarded, and never what is internal', async () => {
    const serverCapabilities = await loadingServerCapabilities

    expect(Object.keys(serverCapabilities).sort()).toEqual(['part', 'read', 'readOpen', 'save'])
    expect(Object.keys(serverCapabilities.part)).toEqual(['read'])
})
