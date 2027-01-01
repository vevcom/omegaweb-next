import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { defineOperation, defineSubOperation, isPrismaClient } from '@/services/serviceOperation'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { Smorekopp, ServiceError } from '@/services/error'
import { prisma as globalPrisma } from '@/prisma-pn-client-instance'
import logger from '@/lib/logger'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import winston from 'winston'
import { z } from 'zod'
import { Writable } from 'stream'
import type { PrismaClient } from '@/prisma-generated-pn-client'

const operationContract = defineContract('serviceOperationTest', {
    addPositiveOnly: {
        data: z.object({ a: z.number(), b: z.number() }),
        authorizer: Require.custom<{ a: number, b: number }>(({ a, b }) => a >= 0 && b >= 0),
    },
    echo: { data: z.union([z.number(), z.boolean(), z.literal('')]).nullable(), authorizer: Require.nothing() },
    inner: { authorizer: Require.nothing() },
    outer: { authorizer: Require.nothing() },
    writeInTransaction: { data: z.object({ fail: z.boolean() }), authorizer: Require.nothing() },
    writeTwice: { data: z.object({ fail: z.boolean() }), authorizer: Require.nothing() },
    opensTransaction: { authorizer: Require.nothing() },
    readMethod: { params: z.object({ id: z.number() }), authorizer: Require.nothing() },
    judgedByMethod: { params: z.object({ id: z.number() }), authorizer: Require.custom<{ id: number }>(() => true) },
    renameMethod: { params: z.object({ id: z.number() }), authorizer: Require.nothing() },
    writeSameMethod: { params: z.object({ id: z.number() }), authorizer: Require.nothing() },
})

const visitor = Session.empty()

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
                session: visitor,
            })

            expect(res).toBe(3)
        })

        test('auth fail', async () => {
            await expect(addPositiveOnly({
                data: {
                    a: -1,
                    b: 2,
                },
                session: visitor,
            })).rejects.toThrow()
        })

        test('internal call', async () => {
            const res = await addPositiveOnly.internalCall({
                data: {
                    a: -1,
                    b: 2,
                },
            })

            expect(res).toBe(1)
        })

        test('data that is null is held to the schema, and is not taken for data left out', async () => {
            await expect(addPositiveOnly<'UNSAFE'>({ data: null, session: visitor }))
                .rejects.toMatchObject({ errorCode: 'BAD DATA' })
            await expect(addPositiveOnly<'UNSAFE'>({ data: undefined, session: visitor }))
                .rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        })

        test.each<number | boolean | '' | null>([
            null, 0, false, '',
        ])('the body is handed %j when its schema takes it', async data => {
            const echo = defineOperation(operationContract.echo, {
                read: false,
                operation: args => ({ given: args.data }),
            })
            expect(await echo({ data, session: visitor })).toEqual({ given: data })
        })
    })

    describe('nested', () => {
        const inner = defineOperation(operationContract.inner, {
            read: true,
            operation: ({ prisma }) => prisma,
        })
        const outer = defineOperation(operationContract.outer, {
            read: true,
            operation: () => inner.internalCall({}),
        })

        test('runs on the global client when the outer call is given none', async () => {
            expect(await outer({ session: visitor })).toBe(globalPrisma)
        })

        test('inherits the client the outer call is given', async () => {
            await globalPrisma.$transaction(async tx => {
                expect(await outer({ prisma: tx, session: visitor })).toBe(tx)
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
            const written = await writeInTransaction({ data: { fail: false }, session: visitor })
            expect(written.inTransaction).toBe(true)
            expect(await exists(written.id)).toBe(true)

            await expect(writeInTransaction({ data: { fail: true }, session: visitor })).rejects.toThrow(ServiceError)
            expect(lastWrittenId).not.toBe(written.id)
            expect(await exists(lastWrittenId)).toBe(false)

            await globalPrisma.notificationMethod.delete({ where: { id: written.id } })
        })

        test('RUNS_IN joins the transaction of a caller in one, also when called at once', async () => {
            const written = await globalPrisma.$transaction(async tx => {
                const results = await Promise.all([
                    writeInTransaction({ data: { fail: false }, prisma: tx, session: visitor }),
                    writeInTransaction({ data: { fail: false }, prisma: tx, session: visitor }),
                ])
                expect(results.every(result => result.inTransaction)).toBe(true)
                const ids = results.map(result => result.id)
                expect(await tx.notificationMethod.count({ where: { id: { in: ids } } })).toBe(2)
                return results
            })
            expect(await exists(written[0].id)).toBe(true)

            await globalPrisma.$transaction(async tx => {
                await writeInTransaction({ data: { fail: false }, prisma: tx, session: visitor })
                throw rollback
            }).catch((error: unknown) => expect(error).toBe(rollback))

            await globalPrisma.notificationMethod.deleteMany({ where: { id: { in: written.map(result => result.id) } } })
        })

        test('a call in the body of a RUNS_IN joins its transaction without being handed the client', async () => {
            const writeTwice = defineOperation(operationContract.writeTwice, {
                read: false,
                transaction: 'RUNS_IN',
                operation: async ({ data, caller }) => {
                    const first = await writeInTransaction({ data: { fail: false }, caller })
                    await writeInTransaction.internalCall({ data })
                    return first.id
                },
            })
            const written = await writeTwice({ data: { fail: false }, session: visitor })
            expect(await exists(written)).toBe(true)
            await globalPrisma.notificationMethod.deleteMany({ where: { id: { in: [written, lastWrittenId] } } })

            const countBefore = await globalPrisma.notificationMethod.count()
            await expect(writeTwice({ data: { fail: true }, session: visitor })).rejects.toThrow(ServiceError)
            expect(await globalPrisma.notificationMethod.count()).toBe(countBefore)
        })

        test('RUNS_IN turns a failure of the transaction itself into a service error', async () => {
            const timeout = new PrismaClientKnownRequestError('Transaction timed out', {
                code: 'P2028',
                clientVersion: 'test',
            })
            const transaction = jest.spyOn(globalPrisma, '$transaction').mockRejectedValueOnce(timeout)

            await expect(writeInTransaction({ data: { fail: false }, session: visitor })).rejects.toMatchObject({
                errorCode: 'SERVER ERROR',
                errors: [{ message: 'Operasjonen tok for lang tid. Prøv igjen.' }],
            })

            transaction.mockRestore()
        })

        test('OPENS is refused inside a transaction', async () => {
            expect(await opensTransaction({ session: visitor })).toEqual(expect.any(Number))
            await globalPrisma.$transaction(async tx => {
                await expect(opensTransaction({ prisma: tx as unknown as PrismaClient, session: visitor }))
                    .rejects.toThrow(Smorekopp)
            })
        })
    })

    describe('what is logged of a database error', () => {
        const noId = { params: { id: -1 } }
        const readMethod = defineOperation(operationContract.readMethod, {
            read: true,
            operation: ({ prisma, params }) => prisma.notificationMethod.findUniqueOrThrow({ where: params }),
        })
        let logged: jest.SpiedFunction<typeof logger.error>

        beforeEach(() => {
            // The tests log few of these errors.
            jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'production' })
            logged = jest.spyOn(logger, 'error').mockImplementation(() => logger)
        })
        afterEach(() => {
            jest.restoreAllMocks()
        })

        test('is nothing when a read finds no row, in its body or for its authorizer', async () => {
            const judgedByMethod = defineOperation(operationContract.judgedByMethod, {
                read: true,
                authorizerData: ({ prisma, params }) => prisma.notificationMethod.findFirstOrThrow({ where: params }),
                operation: () => 'let in',
            })

            await expect(readMethod({ ...noId, session: visitor })).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
            await expect(judgedByMethod({ ...noId, session: visitor })).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
            expect(logged).not.toHaveBeenCalled()
        })

        test('is nothing when a row read together with one that is there is not', async () => {
            const { id } = await globalPrisma.notificationMethod.create({ data: {} })

            const [found, missing] = await Promise.allSettled([
                readMethod({ params: { id }, session: visitor }),
                readMethod({ ...noId, session: visitor }),
            ])
            expect(found).toMatchObject({ status: 'fulfilled', value: { id } })
            expect(missing).toMatchObject({ status: 'rejected', reason: { errorCode: 'NOT FOUND' } })
            expect(logged).not.toHaveBeenCalled()
            await globalPrisma.notificationMethod.delete({ where: { id } })
        })

        test('is the error when a write finds no row', async () => {
            const renameMethod = defineOperation(operationContract.renameMethod, {
                read: false,
                operation: ({ prisma, params: where }) => (
                    prisma.notificationMethod.update({ where, data: { email: true } })
                ),
            })

            await expect(renameMethod({ ...noId, session: visitor })).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
            expect(logged.mock.calls).toContainEqual(['Prisma error:', expect.objectContaining({ code: 'P2025' })])
        })

        test('is the error for every other one, also in a read', async () => {
            const writeSameMethod = defineOperation(operationContract.writeSameMethod, {
                read: false,
                operation: ({ prisma, params: { id } }) => prisma.notificationMethod.createMany({ data: [{ id }, { id }] }),
            })
            const slow = new PrismaClientKnownRequestError('No answer in time', { code: 'P2024', clientVersion: 'test' })
            const find = jest.spyOn(globalPrisma.notificationMethod, 'findUniqueOrThrow').mockRejectedValueOnce(slow)

            await expect(readMethod({ ...noId, session: visitor })).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
            expect(logged.mock.calls).toEqual([['Prisma error:', slow]])
            find.mockRestore()
            logged.mockClear()

            await expect(writeSameMethod({ ...noId, session: visitor })).rejects.toMatchObject({ errorCode: 'DUPLICATE' })
            expect(logged.mock.calls).toEqual([
                ['Prisma', { message: expect.stringContaining('Unique constraint failed') }],
                ['Prisma error:', expect.objectContaining({ code: 'P2002' })],
            ])
        })
    })

    describe('the line in the log of a database error', () => {
        const readMethod = defineOperation(operationContract.readMethod, {
            read: true,
            operation: ({ prisma, params }) => prisma.notificationMethod.findUniqueOrThrow({ where: params }),
        })

        /** The lines the log gets, as JSON, when the read fails with the error of this code. */
        async function linesOf(code: string) {
            const lines: unknown[] = []
            const stream = new Writable({
                write(line, _, done) {
                    lines.push(JSON.parse(String(line)))
                    done()
                },
            })
            const transport = new winston.transports.Stream({ stream, format: winston.format.json() })
            const failure = new PrismaClientKnownRequestError('What the database said', {
                code, clientVersion: 'test', meta: { modelName: 'NotificationMethod' },
            })
            const find = jest.spyOn(globalPrisma.notificationMethod, 'findUniqueOrThrow').mockRejectedValueOnce(failure)
            logger.add(transport)
            await expect(readMethod({ params: { id: -1 }, session: visitor })).rejects.toThrow(ServiceError)
            logger.remove(transport)
            find.mockRestore()
            return lines
        }

        test('holds its code, message, model and stack, also in the tests when the database is in trouble', async () => {
            expect(await linesOf('P2028')).toEqual([expect.objectContaining({
                level: 'error',
                message: 'Prisma error: What the database said',
                code: 'P2028',
                meta: { modelName: 'NotificationMethod' },
                stack: expect.stringContaining('serviceOperations.test.ts'),
            })])
        })

        test('is not written in the tests for an error they provoke', async () => {
            expect(await linesOf('P2002')).toEqual([])
        })
    })

    describe('an owner\'s afterRun', () => {
        const partContract = defineSubContract('afterRunTestPart', { write: { params: z.object({ partId: z.number() }) } })
        const ownerContract = defineContract('afterRunTest', {
            write: partContract.write.implement({ authorizer: Require.permission('LEDGER_ADMIN') }),
        })
        const admin = Session.fromJsObject({ user: null, memberships: [], permissions: ['LEDGER_ADMIN'] })
        const params = { partId: 1 }
        const countMethods = () => globalPrisma.notificationMethod.count()

        /** The owner's operation, with each step noted in `ran`. A step in `failing` throws once it is noted. */
        const ownedWrite = (failing?: 'beforeRun' | 'body' | 'afterRun') => {
            const ran: string[] = []
            const step = (name: string) => {
                ran.push(name)
                if (name === failing) throw new ServiceError('BAD DATA', `${name} failed`)
            }
            const afterRun = jest.fn<(args: object, result: object) => void>()
            const write = defineSubOperation(partContract.write, {
                read: false,
                transaction: 'RUNS_IN',
                operation: async ({ prisma }) => {
                    const { id } = await prisma.notificationMethod.create({ data: {} })
                    step('body')
                    return { id }
                },
            }).implement(ownerContract.write, {
                ownershipCheck: args => args.params.partId === 1,
                beforeRun: () => step('beforeRun'),
                afterRun: async (args, result) => {
                    afterRun(args, result)
                    expect(isPrismaClient(args.prisma)).toBe(false)
                    // The row is not committed yet, so only the transaction's own client sees it.
                    expect(await args.prisma.notificationMethod.count({ where: { id: result.id } })).toBe(1)
                    expect(await globalPrisma.notificationMethod.count({ where: { id: result.id } })).toBe(0)
                    step('afterRun')
                },
            })
            return { write, ran, afterRun }
        }

        test('runs once, after the body, handed the arguments and the result, entered and called internally', async () => {
            const { write, ran, afterRun } = ownedWrite()

            const entered = await write({ params, session: admin })
            expect(ran).toEqual(['beforeRun', 'body', 'afterRun'])
            expect(afterRun).toHaveBeenLastCalledWith(expect.objectContaining({ params }), entered)

            const internal = await write.internalCall({ params })
            expect(ran).toEqual(['beforeRun', 'body', 'afterRun', 'beforeRun', 'body', 'afterRun'])
            expect(afterRun).toHaveBeenLastCalledWith(expect.objectContaining({ params }), internal)

            await globalPrisma.notificationMethod.deleteMany({ where: { id: { in: [entered.id, internal.id] } } })
        })

        test('does not run when the authorizer or the ownership check refuses', async () => {
            const { write, ran } = ownedWrite()

            await expect(write({ params, session: visitor })).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
            await expect(write({ params: { partId: 2 }, session: admin })).rejects.toMatchObject({
                errorCode: 'DISSALLOWED',
            })
            expect(ran).toEqual([])
        })

        test.each(['beforeRun', 'body'] as const)('does not run when the %s throws', async failing => {
            const { write, afterRun } = ownedWrite(failing)

            await expect(write({ params, session: admin })).rejects.toMatchObject({ errorCode: 'BAD DATA' })
            expect(afterRun).not.toHaveBeenCalled()
        })

        test('fails the call with its error when it throws, and the body\'s writes are rolled back', async () => {
            const { write, ran } = ownedWrite('afterRun')
            const countBefore = await countMethods()

            await expect(write({ params, session: admin })).rejects.toMatchObject({
                errorCode: 'BAD DATA',
                errors: [{ message: 'afterRun failed' }],
            })
            expect(ran).toEqual(['beforeRun', 'body', 'afterRun'])
            expect(await countMethods()).toBe(countBefore)
        })

        test('fails a NONE outside a transaction with a service error, and what the body wrote stays', async () => {
            let writtenId = 0
            const write = defineSubOperation(partContract.write, {
                read: false,
                operation: async ({ prisma }) => {
                    writtenId = (await prisma.notificationMethod.create({ data: {} })).id
                },
            }).implement(ownerContract.write, {
                ownershipCheck: () => true,
                afterRun: () => {
                    throw new Error('afterRun failed')
                },
            })

            await expect(write({ params, session: admin })).rejects.toMatchObject({ errorCode: 'UNKNOWN ERROR' })
            expect(await globalPrisma.notificationMethod.count({ where: { id: writtenId } })).toBe(1)

            await globalPrisma.notificationMethod.delete({ where: { id: writtenId } })
        })

        test('is refused when a read is implemented, also where the types do not see it', () => {
            const read = defineSubOperation(partContract.write, { read: true, operation: () => null })
            const implementWith = (options: { ownershipCheck: () => boolean }) =>
                read.implement(ownerContract.write, options)
            const options = { ownershipCheck: () => true, afterRun: () => {} }

            expect(() => implementWith(options)).toThrow(expect.objectContaining({
                errorCode: 'SERVER ERROR',
                errors: [{ message: 'An implementation of a read was given an afterRun.' }],
            }))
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
            await expect(readOwned({ implementationParams: { name: '  Kongen ' }, session: visitor }))
                .resolves.toBe('Kongen')
        })

        test('is handed the default of the owner\'s schema when given none', async () => {
            await expect(readDefaulted({ implementationParams: undefined, session: visitor }))
                .resolves.toEqual({ ownerId: 1 })
        })

        test('runs when the owner\'s schema takes undefined, and is handed undefined', async () => {
            await expect(readUndefined({ implementationParams: undefined, session: visitor })).resolves.toBeUndefined()
        })

        test('refuses implementation params where the owner has no schema of them', async () => {
            await expect(readWithoutParams<'UNSAFE'>({
                implementationParams: { name: 'Kongen' },
                session: visitor,
            })).rejects.toMatchObject({
                errorCode: 'BAD PARAMETERS',
                errors: [{
                    message: 'Service operation recieved implementation params, but has no implementation params schema.',
                }],
            })
        })
    })
})
