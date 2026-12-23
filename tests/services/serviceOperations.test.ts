import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { defineOperation, defineSubOperation, isPrismaClient } from '@/services/serviceOperation'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { Smorekopp, ServiceError } from '@/services/error'
import { prisma as globalPrisma } from '@/prisma-pn-client-instance'
import { withPrismaLog } from 'tests/utils'
import { describe, expect, jest, test } from '@jest/globals'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import { z } from 'zod'
import type { PrismaClient } from '@/prisma-generated-pn-client'

const operationContract = defineContract('serviceOperationTest', {
    addPositiveOnly: {
        data: z.object({ a: z.number(), b: z.number() }),
        authorizer: Require.custom<{ a: number, b: number }>(({ a, b }) => a >= 0 && b >= 0),
    },
    inner: { authorizer: Require.nothing() },
    outer: { authorizer: Require.nothing() },
    writeInTransaction: { data: z.object({ fail: z.boolean() }), authorizer: Require.nothing() },
    opensTransaction: { authorizer: Require.nothing() },
})

describe('service operation', () => {
    describe('simple', () => {
        const addPositiveOnly = defineOperation(operationContract.addPositiveOnly, {
            read: false,
            authorizerData: ({ data }) => data,
            operation: ({ data: { a, b } }) => a + b,
        })

        test('method result', async () => {
            const res = await addPositiveOnly({
                data: {
                    a: 1,
                    b: 2,
                },
            })

            expect(res).toBe(3)
        })

        test('auth fail', async () => {
            await expect(addPositiveOnly({
                data: {
                    a: -1,
                    b: 2,
                },
            })).rejects.toThrow()
        })

        test('bypass auth', async () => {
            const res = await addPositiveOnly({
                data: {
                    a: -1,
                    b: 2,
                },
                bypassAuth: true,
            })

            expect(res).toBe(1)
        })
    })

    describe('nested', () => {
        // Simple service operation that returns its own context. The session is no body's, so the log of
        // the statement it sends says which it runs with.
        const inner = defineOperation(operationContract.inner, {
            read: true,
            operation: async (context) => {
                await context.prisma.user.count()
                return context
            },
        })

        // Outer service operation that calls the inner one and returns its context
        const outer = defineOperation(operationContract.outer, {
            read: true,
            operation: async () => await inner({}),
        })

        test('nested context global defaults', async () => {
            const { result: res, log } = await withPrismaLog(() => outer({}))

            expect(log).toContainEqual(expect.objectContaining({ userId: undefined, apiKey: undefined, bypassAuth: false }))
            expect(res.prisma).toBe(globalPrisma)
        })

        test('nested context override bypassAuth', async () => {
            const { result: res, log } = await withPrismaLog(() => outer({ bypassAuth: true }))

            expect(log).toContainEqual(expect.objectContaining({ userId: undefined, apiKey: undefined, bypassAuth: true }))
            expect(res.prisma).toBe(globalPrisma)
        })

        test('nested context override session', async () => {
            const customSession = Session.fromJsObject({
                apiKeyId: 1919,
                memberships: [],
                permissions: [],
                user: null,
            })

            const { result: res, log } = await withPrismaLog(() => outer({ session: customSession }))

            expect(log).toContainEqual(expect.objectContaining({ apiKey: 1919, bypassAuth: false }))
            expect(res.prisma).toBe(globalPrisma)
        })

        test('nested context override prisma', async () => {
            await globalPrisma.$transaction(async (tx) => {
                const { result: res, log } = await withPrismaLog(() => outer({ prisma: tx }))

                expect(log).toContainEqual(
                    expect.objectContaining({ userId: undefined, apiKey: undefined, bypassAuth: false })
                )
                expect(res.prisma).toBe(tx)
            })
        })
    })

    describe('transactions', () => {
        const rollback = new Error('rollback')
        let lastWrittenId = 0

        // Writes a row, and says whether it got a transaction client. Fails after the write when asked.
        const writeInTransaction = defineOperation(operationContract.writeInTransaction, {
            read: false,
            transaction: 'RUNS_IN',
            operation: async ({ prisma, data }) => {
                const methods = await prisma.notificationMethod.create({ data: {} })
                lastWrittenId = methods.id
                if (data.fail) throw new ServiceError('BAD DATA', 'Asked to fail')
                return { id: methods.id, inTransaction: !isPrismaClient(prisma) }
            },
        })

        const opensTransaction = defineOperation(operationContract.opensTransaction, {
            read: false,
            transaction: 'OPENS',
            operation: ({ prisma }) => prisma.$transaction(tx => tx.notificationMethod.count()),
        })

        const exists = async (id: number) => (await globalPrisma.notificationMethod.findUnique({ where: { id } })) !== null

        test('RUNS_IN opens a transaction for a caller outside one, which a failure rolls back', async () => {
            const written = await writeInTransaction({ data: { fail: false } })
            expect(written.inTransaction).toBe(true)
            expect(await exists(written.id)).toBe(true)

            await expect(writeInTransaction({ data: { fail: true } })).rejects.toThrow(ServiceError)
            expect(lastWrittenId).not.toBe(written.id)
            expect(await exists(lastWrittenId)).toBe(false)

            await globalPrisma.notificationMethod.delete({ where: { id: written.id } })
        })

        test('RUNS_IN joins the transaction of a caller in one, also when called at once', async () => {
            const written = await globalPrisma.$transaction(async tx => {
                const results = await Promise.all([
                    writeInTransaction({ data: { fail: false }, prisma: tx }),
                    writeInTransaction({ data: { fail: false }, prisma: tx }),
                ])
                expect(results.every(result => result.inTransaction)).toBe(true)
                const ids = results.map(result => result.id)
                expect(await tx.notificationMethod.count({ where: { id: { in: ids } } })).toBe(2)
                return results
            })
            expect(await exists(written[0].id)).toBe(true)

            await globalPrisma.$transaction(async tx => {
                await writeInTransaction({ data: { fail: false }, prisma: tx })
                throw rollback
            }).catch((error: unknown) => expect(error).toBe(rollback))

            await globalPrisma.notificationMethod.deleteMany({ where: { id: { in: written.map(result => result.id) } } })
        })

        test('RUNS_IN turns a failure of the transaction itself into a service error', async () => {
            const timeout = new PrismaClientKnownRequestError('Transaction timed out', {
                code: 'P2028',
                clientVersion: 'test',
            })
            const transaction = jest.spyOn(globalPrisma, '$transaction').mockRejectedValueOnce(timeout)

            await expect(writeInTransaction({ data: { fail: false } })).rejects.toMatchObject({
                errorCode: 'SERVER ERROR',
                errors: [{ message: 'Operasjonen tok for lang tid. Prøv igjen.' }],
            })

            transaction.mockRestore()
        })

        test('OPENS is refused inside a transaction', async () => {
            expect(await opensTransaction({})).toEqual(expect.any(Number))
            await globalPrisma.$transaction(async tx => {
                await expect(opensTransaction({ prisma: tx as unknown as PrismaClient })).rejects.toThrow(Smorekopp)
            })
        })
    })

    describe('a sub-operation made from an entry', () => {
        const ownedContract = defineSubContract('ownedByName', { read: {} })
        const ownerContract = defineContract('ownerByName', {
            readOwned: ownedContract.read.implement({
                implementationParams: z.object({ name: z.string().trim() }),
                authorizer: Require.nothing(),
            }),
            readDefaulted: ownedContract.read.implement({
                implementationParams: z.object({ ownerId: z.number() }).default({ ownerId: 1 }),
                authorizer: Require.nothing(),
            }),
            readUndefined: ownedContract.read.implement({
                implementationParams: z.undefined(),
                authorizer: Require.nothing(),
            }),
            readWithoutParams: ownedContract.read.implement({ authorizer: Require.nothing() }),
        })
        const readOwned = defineSubOperation(ownedContract.read, {
            read: true,
            implementationParams: ownerContract.readOwned.implementationParams,
            operation: ({ implementationParams }) => implementationParams.name,
        }).implement(ownerContract.readOwned, { ownershipCheck: () => true })
        const readDefaulted = defineSubOperation(ownedContract.read, {
            read: true,
            implementationParams: ownerContract.readDefaulted.implementationParams,
            operation: ({ implementationParams }) => implementationParams,
        }).implement(ownerContract.readDefaulted, { ownershipCheck: () => true })
        const readUndefined = defineSubOperation(ownedContract.read, {
            read: true,
            implementationParams: ownerContract.readUndefined.implementationParams,
            operation: ({ implementationParams }) => implementationParams,
        }).implement(ownerContract.readUndefined, { ownershipCheck: () => true })
        const readWithoutParams = defineSubOperation(ownedContract.read, {
            read: true,
            operation: () => 'read',
        }).implement(ownerContract.readWithoutParams, { ownershipCheck: () => true })

        test('is handed the owner\'s implementation params, parsed, when it reads them', async () => {
            await expect(readOwned({ implementationParams: { name: '  Kongen ' } })).resolves.toBe('Kongen')
        })

        test('is handed the default of the owner\'s schema when given none', async () => {
            await expect(readDefaulted({ implementationParams: undefined })).resolves.toEqual({ ownerId: 1 })
        })

        test('runs when the owner\'s schema takes undefined, and is handed undefined', async () => {
            await expect(readUndefined({ implementationParams: undefined })).resolves.toBeUndefined()
        })

        test('refuses implementation params where the owner has no schema of them', async () => {
            await expect(readWithoutParams<'UNSAFE'>({ implementationParams: { name: 'Kongen' } })).rejects.toMatchObject({
                errorCode: 'BAD PARAMETERS',
                errors: [{
                    message: 'Service operation recieved implementation params, but has no implementation params schema.',
                }],
            })
        })
    })
})
