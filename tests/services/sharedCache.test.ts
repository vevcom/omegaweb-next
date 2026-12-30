import { inRender } from 'tests/app/serverRender'
import { deleteWritesOfNamespaces, newNamespace } from 'tests/redis'
import { withAdminClient } from 'tests/testDatabase'
import { apiHandler } from '@/api/apiHandler'
import { companySessionTokenOf, sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { Require } from '@/auth/authorizer/Require'
import { ServerSession } from '@/auth/session/ServerSession'
import { Session } from '@/auth/session/Session'
import { LocalCache } from '@/lib/localCache'
import logger from '@/lib/logger'
import { RedisSharedCache, redisUrl } from '@/lib/redisSharedCache'
import {
    MapSharedCache, SHARED_CACHE_SIZE, SHARED_CACHE_TIME_LIMIT_MS, SharedCache, SharedCacheKey,
} from '@/lib/sharedCache'
import { prisma } from '@/prisma-pn-client-instance'
import { cmsImageOperations } from '@/services/cms/images/operations'
import { cmsLinkOperations } from '@/services/cms/links/operations'
import { cmsParagraphOperations } from '@/services/cms/paragraphs/operations'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { permissionOperations } from '@/services/permissions/operations'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { socialIconsOperations } from '@/services/socialIcons/operations'
import { afterAll, afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { Client as DatabaseClient } from 'pg'
import { z } from 'zod'
import { randomUUID } from 'crypto'
import type { Prisma } from '@/prisma-generated-pn-client'
import type { Permission } from '@/prisma-generated-pn-types'
import type { TransactionFlag } from '@/services/serviceOperation'

type Client = Prisma.TransactionClient

const contract = contractOfItsOwn()
const session = Session.empty()

const quotes = sharedRead(client => client.omegaQuote.count())
const licenses = sharedRead(client => client.license.count())
const readElsewhere = defineOperation(contract.ask, { read: true, operation: () => 'read from another system' })

const writeQuotes = (client: Client) => client.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })
const writeIt = (transaction: TransactionFlag) => defineOperation(contract.ask, {
    transaction,
    read: false,
    operation: ({ prisma: client }) => writeQuotes(client),
})

/** Each test begins a cache of its own, in Redis under a namespace of its own. */
const kinds: [string, () => Promise<unknown>][] = [['a map', () => Promise.resolve(MapSharedCache.beginForProcess())]]
if (redisUrl) {
    const url = redisUrl
    kinds.push(['Redis', () => RedisSharedCache.beginForProcess(url, 'test', newNamespace()).whenReady()])
}

afterEach(() => {
    jest.restoreAllMocks()
})

afterAll(async () => {
    SharedCache.stopForProcess()
    await deleteWritesOfNamespaces()
})

describe.each(kinds)('with the cache in %s', (_kind, begin) => {
    beforeEach(async () => {
        await begin()
        quotes.runs.mockClear()
        licenses.runs.mockClear()
    })

    describe('a shared read', () => {
        test('is answered from the shared cache in the next request', async () => {
            await inARequest(quotes.read)
            await inARequest(quotes.read)

            expect(quotes.runs).toHaveBeenCalledTimes(1)
        })

        const writes: [string, () => Promise<unknown>][] = [
            ['an operation in a request', () => inARequest(() => writeIt('NONE')({ session }))],
            ['an operation called with no local cache, as an action is', () => writeIt('NONE')({ session })],
            ['an API handler', () => apiHandler({
                serviceOperation: writeIt('NONE'),
                session: () => Promise.resolve(session),
            })(new Request('https://omega.ntnu.no/api/v1/quotes', { method: 'POST' }))],
            ['an operation that runs in a transaction', () => writeIt('RUNS_IN')({ session })],
            ['a transaction that is rolled back', () => expect(prisma.$transaction(async tx => {
                await writeQuotes(tx)
                throw new Error('rolled back')
            })).rejects.toThrow('rolled back')],
            ['a write outside every operation', () => writeQuotes(prisma)],
        ]

        test.each(writes)('is read again in the next request after a write to its table by %s, and not others', async (
            _, write
        ) => {
            await inARequest(async () => [await quotes.read(), await licenses.read()])
            await write()
            await inARequest(async () => [await quotes.read(), await licenses.read()])

            expect(quotes.runs).toHaveBeenCalledTimes(2)
            expect(licenses.runs).toHaveBeenCalledTimes(1)
        })

        test('is read again in the next request after raw SQL that writes, whatever tables it read', async () => {
            await inARequest(async () => [await quotes.read(), await licenses.read()])
            await prisma.$executeRaw`UPDATE "OmegaQuote" SET quote = 'none' WHERE id = -1`
            await inARequest(async () => [await quotes.read(), await licenses.read()])

            expect(quotes.runs).toHaveBeenCalledTimes(2)
            expect(licenses.runs).toHaveBeenCalledTimes(2)
        })

        test('is not read again before a transaction that writes its table has committed', async () => {
            await inARequest(quotes.read)
            await prisma.$transaction(async tx => {
                await writeQuotes(tx)
                await inARequest(quotes.read)
                expect(quotes.runs).toHaveBeenCalledTimes(1)
            })
            await inARequest(quotes.read)

            expect(quotes.runs).toHaveBeenCalledTimes(2)
        })

        test('is read again once its time limit has passed since it was read, however often it is asked for', async () => {
            const startedAt = Date.now()
            await inARequest(quotes.read)
            jest.spyOn(Date, 'now').mockReturnValue(startedAt + SHARED_CACHE_TIME_LIMIT_MS - 1000)
            await inARequest(quotes.read)
            expect(quotes.runs).toHaveBeenCalledTimes(1)

            jest.spyOn(Date, 'now').mockReturnValue(startedAt + SHARED_CACHE_TIME_LIMIT_MS + 1000)
            await inARequest(quotes.read)
            expect(quotes.runs).toHaveBeenCalledTimes(2)
        })

        test('has its time limit counted from when its read began, not from when it was kept', async () => {
            const slow = slowSharedRead()
            const startedAt = Date.now()

            const underWay = inARequest(slow.read)
            await slow.waiting
            jest.spyOn(Date, 'now').mockReturnValue(startedAt + SHARED_CACHE_TIME_LIMIT_MS - 1000)
            slow.open()
            await underWay
            await inARequest(slow.read)
            expect(slow.runs).toHaveBeenCalledTimes(1)

            jest.spyOn(Date, 'now').mockReturnValue(startedAt + SHARED_CACHE_TIME_LIMIT_MS + 1000)
            await inARequest(slow.read)
            expect(slow.runs).toHaveBeenCalledTimes(2)
        })

        test('runs its authorizer in every request, so who may not read is refused while others are answered', async () => {
            const [authorizerRuns, runs] = [jest.fn(), jest.fn()]
            const forAdmins = defineOperation(contractOfItsOwn().askAsAdmin, {
                read: true,
                shared: true,
                authorizerData: () => {
                    authorizerRuns()
                    return { asked: true as const }
                },
                operation: async ({ prisma: client }) => {
                    runs()
                    return await client.omegaQuote.count()
                },
            })
            const readAs = (...permissions: Permission[]) => inARequest(() => forAdmins({
                session: Session.fromDefaultPermissions(permissions),
            }))

            await readAs('FRONTPAGE_ADMIN')
            await expect(readAs()).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
            await readAs('FRONTPAGE_ADMIN', 'USERS_USE')

            expect(runs).toHaveBeenCalledTimes(1)
            expect(authorizerRuns).toHaveBeenCalledTimes(3)
        })

        test('gives every caller a copy of its own, also the one whose read it was, with its dates as dates', async () => {
            const at = new Date(5)
            const list = sharedRead(async client => ({ quotes: await client.omegaQuote.count(), at, list: ['kept'] }))

            const first = await inARequest(list.read)
            first.list.push('changed by the first')
            const second = await inARequest(list.read)
            second.list.push('changed by the second')

            expect(await inARequest(list.read)).toEqual({ quotes: first.quotes, at, list: ['kept'] })
            expect(list.runs).toHaveBeenCalledTimes(1)
        })

        test('is filled with no answer of the request\'s local cache, which may be from before a write', async () => {
            const licenseCount = defineOperation(contract.ask, {
                read: true,
                operation: ({ prisma: client }) => client.license.count(),
            })
            const throughIt = sharedRead(() => licenseCount.internalCall({}))
            const readByTheRequest = Promise.withResolvers<void>()
            const writtenByAnother = Promise.withResolvers<void>()

            const request = inARequest(async () => {
                await licenseCount.internalCall({})
                readByTheRequest.resolve()
                await writtenByAnother.promise
                return await throughIt.read()
            })
            await readByTheRequest.promise
            await prisma.license.create({ data: { name: `written by another request ${randomUUID()}`, link: '' } })
            writtenByAnother.resolve()
            await request

            expect(await inARequest(throughIt.read)).toBe(await prisma.license.count())
        })

        test('is filled with no shared answer either, which could be given for longer than the time limit', async () => {
            const throughIt = sharedRead(() => quotes.read())

            await inARequest(quotes.read)
            await inARequest(throughIt.read)

            expect(quotes.runs).toHaveBeenCalledTimes(2)
        })

        test('shares one run between the calls made while it runs', async () => {
            await Promise.all([inARequest(quotes.read), inARequest(quotes.read)])

            expect(quotes.runs).toHaveBeenCalledTimes(1)
        })

        test('does not share a failure, neither with a later call nor with one made while it ran', async () => {
            let failures = 0
            const failsOnce = sharedRead(async client => {
                const count = await client.omegaQuote.count()
                if (failures++ === 0) throw new Error('failed')
                return count
            })

            const [failed, madeWhileItRan] = await Promise.allSettled([
                inARequest(failsOnce.read), inARequest(failsOnce.read),
            ])
            await inARequest(failsOnce.read)

            expect([failed.status, madeWhileItRan.status]).toEqual(['rejected', 'fulfilled'])
            expect(failsOnce.runs).toHaveBeenCalledTimes(2)
        })

        test('is not kept when a write to its table ended while it was read', async () => {
            const slow = slowSharedRead()

            const underWay = inARequest(slow.read)
            await slow.waiting
            await writeQuotes(prisma)
            slow.open()
            await underWay
            await inARequest(slow.read)

            expect(slow.runs).toHaveBeenCalledTimes(2)
        })

        test('is not shared with a call made while it runs when a write to its table has ended since it began', async () => {
            const slow = slowSharedRead()

            const underWay = inARequest(slow.read)
            await slow.waiting
            await writeQuotes(prisma)
            const askedAfterTheWrite = inARequest(slow.read)
            // It has a run of its own while the first still waits.
            while (slow.runs.mock.calls.length < 2) await new Promise(resolve => setTimeout(resolve, 5))
            slow.open()
            await Promise.all([underWay, askedAfterTheWrite])

            expect(slow.runs).toHaveBeenCalledTimes(2)
        })

        test('is not shared with a call made once its time limit has passed, though it still runs', async () => {
            const slow = slowSharedRead()
            const startedAt = Date.now()

            const underWay = inARequest(slow.read)
            await slow.waiting
            jest.spyOn(Date, 'now').mockReturnValue(startedAt + SHARED_CACHE_TIME_LIMIT_MS + 1000)
            const askedTooLate = inARequest(slow.read)
            while (slow.runs.mock.calls.length < 2) await new Promise(resolve => setTimeout(resolve, 5))
            slow.open()
            await Promise.all([underWay, askedTooLate])

            expect(slow.runs).toHaveBeenCalledTimes(2)
        })

        test('adds its tables to the read that asked for it while it ran for another', async () => {
            const slow = slowSharedRead()
            const outerRuns = jest.fn()
            const readThroughIt = defineOperation(contract.ask, {
                read: true,
                operation: async () => {
                    outerRuns()
                    return await slow.read()
                },
            })

            const underWay = inARequest(slow.read)
            await slow.waiting
            await inARequest(async () => {
                const joining = readThroughIt({ session })
                // Asked for after it on the one connection, so it has joined the run once this is answered.
                await licenses.read()
                slow.open()
                await joining
                await prisma.license.updateMany({ where: { id: -1 }, data: { link: 'none' } })
                await readThroughIt({ session })
                expect(slow.runs).toHaveBeenCalledTimes(1)
                expect(outerRuns).toHaveBeenCalledTimes(1)

                await writeQuotes(prisma)
                await readThroughIt({ session })
            })
            await underWay

            expect(outerRuns).toHaveBeenCalledTimes(2)
        })

        test.each([
            ['when it is read for it', false],
            ['when the shared cache answers', true],
        ])('adds its tables to the read that asked for it, %s', async (_, isKept) => {
            const outerRuns = jest.fn()
            const readThroughIt = defineOperation(contract.ask, {
                read: true,
                operation: async () => {
                    outerRuns()
                    return await quotes.read()
                },
            })

            if (isKept) await inARequest(quotes.read)
            await inARequest(async () => {
                await readThroughIt({ session })
                await prisma.license.updateMany({ where: { id: -1 }, data: { link: 'none' } })
                await readThroughIt({ session })
                expect(outerRuns).toHaveBeenCalledTimes(1)

                await writeQuotes(prisma)
                await readThroughIt({ session })
            })

            expect(quotes.runs).toHaveBeenCalledTimes(2)
            expect(outerRuns).toHaveBeenCalledTimes(2)
        })

        test('that repairs answers with what it made, and once more reads it, before it is shared', async () => {
            const special = 'FRONTPAGE_1'
            const readSpecial = () => inARequest(
                () => cmsParagraphOperations.readSpecial.internalCall({ params: { special } })
            )
            await prisma.cmsParagraph.deleteMany({ where: { special } })
            jest.spyOn(logger, 'error').mockImplementation(() => logger)
            const finds = jest.spyOn(prisma.cmsParagraph, 'findUnique')

            const made = await readSpecial()
            expect([await readSpecial(), await readSpecial()]).toEqual([made, made])

            expect(finds).toHaveBeenCalledTimes(2)
            expect(await prisma.cmsParagraph.count({ where: { special } })).toBe(1)
        })

        test('that repairs has the render forget what read no table, as any call of what is no read has', async () => {
            const [elsewhereRuns, write] = [jest.fn(), defineOperation(contract.ask, { read: false, operation: () => null })]
            const countedElsewhere = defineOperation(contract.ask, { read: true, operation: () => elsewhereRuns() })
            const repairs = sharedRead(async client => {
                await write.internalCall({})
                return await client.omegaQuote.count()
            })

            await inARequest(async () => {
                await countedElsewhere({ session })
                await repairs.read()
                await countedElsewhere({ session })
            })

            expect(elsewhereRuns).toHaveBeenCalledTimes(2)
        })
    })

    test.each<[string, () => Promise<unknown>]>([
        ['the default permissions', () => permissionOperations.readDefaultPermissions.internalCall({})],
        ['a standard image', () => standardImageCollectionOperations.readStandardImage.internalCall({
            params: { standardImage: 'DEFAULT_IMAGE' },
        })],
        ['a special cms image', () => cmsImageOperations.readSpecial.internalCall({ params: { special: 'FRONTPAGE_1' } })],
        ['a special cms link', () => cmsLinkOperations.readSpecial.internalCall({ params: { special: 'FRONTPAGE_1' } })],
        ['a special cms paragraph', () => cmsParagraphOperations.readSpecial.internalCall({
            params: { special: 'FRONTPAGE_1' },
        })],
        ['special social icons', () => socialIconsOperations.internal.readSpecial.internalCall({
            params: { special: 'FRONTPAGE_FOOTER' },
        })],
    ])('%s is shared, so the next request asks the database nothing for it', async (_, read) => {
        const first = await inARequest(read)
        const statements = jest.spyOn(DatabaseClient.prototype, 'query')

        expect(await inARequest(read)).toEqual(first)
        expect(statements).not.toHaveBeenCalled()

        await SharedCache.withNoneInForce(() => inARequest(read))
        expect(statements).toHaveBeenCalled()
    })

    describe('the key of a shared read', () => {
        test('is what was asked, also when the read changes what it was handed', async () => {
            const changesItsParams = defineOperation(contractOfItsOwn().askNumbered, {
                read: true,
                shared: true,
                operation: async ({ prisma: client, params }) => {
                    const asked = params.position
                    params.position = 2
                    return [asked, await client.omegaQuote.count()]
                },
            })
            const ask = async (position: number) => (await changesItsParams({ params: { position }, session }))[0]

            expect([await ask(1), await ask(2), await ask(1)]).toEqual([1, 2, 1])
        })

        test('tells two owners, their implementation params and the internal calls apart', async () => {
            const runs = jest.fn()
            const { part, first: firstEntries, second: secondEntries } = contractOfItsOwn()
            const subOperation = sharedPart(part, runs)
            const first = subOperation.implement(firstEntries.read, { ownershipCheck: () => true })
            const second = subOperation.implement(secondEntries.read, { ownershipCheck: () => true })
            const calls = [
                () => first({ implementationParams: { ownerId: 1 }, session }),
                () => first({ implementationParams: { ownerId: 2 }, session }),
                () => second({ implementationParams: { ownerId: 1 }, session }),
                () => subOperation.internalCall({}),
            ]

            for (const call of [...calls, ...calls]) await inARequest(call)

            expect(runs).toHaveBeenCalledTimes(calls.length)
        })

        test('is asked for after the ownership check and beforeRun, whose refusal wins over a kept answer', async () => {
            const [checks, runs] = [jest.fn<() => boolean>().mockReturnValue(true), jest.fn()]
            const beforeRun = jest.fn<() => void>()
            const { part, first } = contractOfItsOwn()
            const owned = sharedPart(part, runs).implement(first.read, { ownershipCheck: checks, beforeRun })
            const ask = () => inARequest(() => owned({ implementationParams: { ownerId: 1 }, session }))

            await ask()
            await ask()
            expect(runs).toHaveBeenCalledTimes(1)
            expect(beforeRun).toHaveBeenCalledTimes(2)

            checks.mockReturnValue(false)
            await expect(ask()).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })
        })
    })

    describe('a shared read is not shared', () => {
        const callers: [string, <Result>(callback: () => Promise<Result>) => Promise<Result>][] = [
            ['in a request', inARequest],
            ['with no local cache in force, as where the session is made', callback => callback()],
        ]

        describe.each(callers)('called %s', (_, call) => {
            test.each([
                ['when it reads no table', sharedRead(() => Promise.resolve('read from another system'))],
                ['when its tables cannot be told', sharedRead(
                    client => client.$queryRaw`SELECT count(*)::int FROM "OmegaQuote"`
                )],
                ['when it asks for a read of another system', sharedRead(async client => {
                    await client.omegaQuote.count()
                    return await readElsewhere.internalCall({})
                })],
            ])('%s', async (__, read) => {
                await call(read.read)
                await call(read.read)

                expect(read.runs).toHaveBeenCalledTimes(2)
            })
        })

        const noPlainData: [string, (count: number) => unknown][] = [
            ['a class instance', count => new Quotes(count)],
            ['an object with one in a list', count => ({ list: [new Quotes(count)] })],
        ]

        test.each(noPlainData)('when its answer is no plain data but %s, with one warning', async (_, answer) => {
            const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
            const instance = sharedRead(async client => answer(await client.omegaQuote.count()))

            const first = await inARequest(instance.read)
            expect(await inARequest(instance.read)).toStrictEqual(first)

            expect(instance.runs).toHaveBeenCalledTimes(2)
            expect(warn).toHaveBeenCalledTimes(1)
        })

        test('when it is asked with what is no plain data, with one warning', async () => {
            const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)
            const key = new SharedCacheKey<number>(randomUUID())
            const runs = jest.fn(() => prisma.omegaQuote.count())
            const ask = () => SharedCache.inForce()?.remember(key, async () => await runs(), { of: new Quotes(1) })

            await ask()
            await ask()

            expect(runs).toHaveBeenCalledTimes(2)
            expect(warn).toHaveBeenCalledTimes(1)
        })

        test('when its authorizer hands it a filter', async () => {
            const runs = jest.fn()
            const filtered = defineOperation(contractOfItsOwn().askFiltered, {
                read: true,
                shared: true,
                operation: async ({ prisma: client }, filter) => {
                    runs()
                    return await client.omegaQuote.count({ where: filter })
                },
            })

            await inARequest(() => filtered({ session }))
            await inARequest(() => filtered({ session }))

            expect(runs).toHaveBeenCalledTimes(2)
        })

        test('in a transaction', async () => {
            await quotes.read()
            await prisma.$transaction(async tx => {
                await quotes.read(undefined, tx)
                await quotes.read(undefined, tx)
            })
            expect(quotes.runs).toHaveBeenCalledTimes(3)

            await quotes.read()
            expect(quotes.runs).toHaveBeenCalledTimes(3)
        })

        test('when it is given another root client than the app\'s own, which it then reads from', async () => {
            const another = clientWithMoreQuotes(1000)
            const readFromAnother = () => inARequest(() => quotes.read(undefined, another))
            const readFromTheApps = () => inARequest(quotes.read)
            const count = await prisma.omegaQuote.count()

            expect(await readFromAnother()).toBe(count + 1000)
            expect(await readFromTheApps()).toBe(count)
            expect(await readFromAnother()).toBe(count + 1000)
            expect(quotes.runs).toHaveBeenCalledTimes(3)

            expect(await readFromTheApps()).toBe(count)
            expect(quotes.runs).toHaveBeenCalledTimes(3)
        })

        test('while something that is no read runs', async () => {
            const readsWhileItRuns = defineOperation(contract.ask, {
                read: false,
                operation: async () => [await quotes.read(), await quotes.read()],
            })

            await readsWhileItRuns({ session })
            await inARequest(quotes.read)

            expect(quotes.runs).toHaveBeenCalledTimes(3)
        })
    })
})

describe('in the memory of the process', () => {
    beforeEach(() => {
        MapSharedCache.beginForProcess()
        quotes.runs.mockClear()
    })

    test('a cache keeps the most recently used answers, as many as the size allows', async () => {
        for (let position = 0; position < SHARED_CACHE_SIZE; position++) await quotes.read(position)
        await quotes.read(0)
        await licenses.read()
        await quotes.read(0)
        expect(quotes.runs).toHaveBeenCalledTimes(SHARED_CACHE_SIZE)

        await quotes.read(1)
        expect(quotes.runs).toHaveBeenCalledTimes(SHARED_CACHE_SIZE + 1)
    })

    test('the cache of the process is told of writes until another is begun', async () => {
        const before = jest.spyOn(MapSharedCache.beginForProcess(), 'tell')
        const after = jest.spyOn(MapSharedCache.beginForProcess(), 'tell')

        await writeQuotes(prisma)

        expect(before).not.toHaveBeenCalled()
        expect(after).toHaveBeenCalledTimes(1)
    })

    test('the shared cache is one for the process, and a copy of the module asks the same', async () => {
        jest.resetModules()
        const copy = await import('@/lib/sharedCache')
        expect(copy.SharedCache).not.toBe(SharedCache)
        expect(copy.SharedCache.inForce()).toBe(SharedCache.inForce())
        expect(copy.SharedCache.withNoneInForce(() => SharedCache.inForce())).toBeUndefined()
    })

    test('an answer read in one runtime is given in the other, whose copy of the read has the same name', async () => {
        jest.resetModules()
        const copy = await import('@/lib/sharedCache')
        const name = randomUUID()
        const runs = jest.fn(async () => await prisma.omegaQuote.count())

        const read = await SharedCache.inForce()?.remember(new SharedCacheKey<number>(name), runs, {})
        const given = await copy.SharedCache.inForce()?.remember(new copy.SharedCacheKey<number>(name), runs, {})

        expect(runs).toHaveBeenCalledTimes(1)
        expect(given).toBe(read)
    })

    describe('the default permissions, written by another process', () => {
        /** What no watcher of this process sees. */
        const setElsewhere = (permission: Permission) => withAdminClient(async client => {
            await client.query('DELETE FROM "DefaultPermission"')
            await client.query('INSERT INTO "DefaultPermission" (permission) VALUES ($1)', [permission])
        })
        const ofVisitor = async () => (await ServerSession.fromNextAuthSession(null)).permissions

        const tokens: [string, () => Promise<{ permissions: Permission[] }>][] = [
            ['a user', async () => {
                const { id } = await prisma.user.create({
                    data: {
                        username: 'delt',
                        email: 'delt@example.com',
                        bioParagraph: { create: {} },
                        ledgerAccount: { create: { type: 'USER' } },
                    },
                })
                return await sessionTokenOf(id, 'credentials')
            }],
            ['a company user', async () => {
                const company = await prisma.company.create({ data: { name: 'Delt AS', description: '' } })
                const { id } = await prisma.companyUser.create({
                    data: { companyId: company.id, email: 'delt@example.com', firstname: 'Kari', lastname: 'Nordmann' },
                })
                return await companySessionTokenOf(id)
            }],
        ]

        test.each(tokens)('are read into the token of %s as they are, though a visitor is still given those kept', async (
            _, makeToken
        ) => {
            await setElsewhere('USERS_USE')
            expect(await ofVisitor()).toEqual(['USERS_USE'])
            await setElsewhere('OMEGAQUOTES_USE')

            expect(await ofVisitor()).toEqual(['USERS_USE'])
            expect((await makeToken()).permissions).toEqual(['OMEGAQUOTES_USE'])
        })
    })
})

test('a second shared read of one entry is refused where it is defined, and only logged in production', () => {
    const { ask } = contractOfItsOwn()
    const define = () => defineOperation(ask, { read: true, shared: true, operation: () => 0 })
    define()

    expect(define).toThrow(ask.name)

    const error = jest.spyOn(logger, 'error').mockImplementation(() => logger)
    jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'production' })
    define()
    expect(error).toHaveBeenCalledWith(expect.stringContaining(ask.name))
})

/** A request with a local cache of its own, as a render has. */
async function inARequest<Result>(callback: () => Promise<Result>) {
    const { promise, resolve } = Promise.withResolvers<Result>()
    await inRender(async () => resolve(await LocalCache.forRender().during(callback)))
    return promise
}

class Quotes {
    public constructor(public readonly count: number) {}
}

function sharedRead<Answer>(read: (client: Client) => Promise<Answer>) {
    const runs = jest.fn()
    const operation = defineOperation(contractOfItsOwn().askNumbered, {
        read: true,
        shared: true,
        operation: async ({ prisma: client }) => {
            runs()
            return await read(client)
        },
    })
    return {
        read: (position?: number, client?: Client) => operation({ params: { position }, session, prisma: client }),
        runs,
    }
}

/** Another root client than the app's own, whose reads are watched as the app's are, so an answer from it could be kept. */
function clientWithMoreQuotes(more: number) {
    const omegaQuote = { count: async () => await prisma.omegaQuote.count() + more }
    return new Proxy(prisma, {
        get: (client, key): unknown => (key === 'omegaQuote' ? omegaQuote : Reflect.get(client, key)),
    })
}

/** A shared read of the quotes, which has read them once `waiting` resolves and answers once it is opened. */
function slowSharedRead() {
    const { promise: waiting, resolve: wait } = Promise.withResolvers<void>()
    const { promise: opened, resolve: open } = Promise.withResolvers<void>()
    return {
        ...sharedRead(async client => {
            const count = await client.omegaQuote.count()
            wait()
            await opened
            return count
        }),
        waiting,
        open,
    }
}

function sharedPart(part: ReturnType<typeof contractOfItsOwn>['part'], runs: () => void) {
    return defineSubOperation(part.read, {
        read: true,
        shared: true,
        operation: async ({ prisma: client }) => {
            runs()
            return await client.omegaQuote.count()
        },
    })
}

/** A contract of its own for each shared read made here, since its answers are kept by the name of its entry. */
function contractOfItsOwn() {
    const name = randomUUID()
    const part = defineSubContract(`sharedCacheTestPart ${name}`, { read: {} })
    const owner = { implementationParams: z.object({ ownerId: z.number() }), authorizers: { read: Require.nothing() } }
    return {
        part,
        ...defineContract(`sharedCacheTest ${name}`, {
            ask: { authorizer: Require.nothing() },
            askNumbered: { params: z.object({ position: z.number().optional() }), authorizer: Require.nothing() },
            askAsAdmin: {
                authorizer: Require.permission('FRONTPAGE_ADMIN').custom<{ asked: true }>(({ asked }) => asked),
            },
            askFiltered: { authorizer: Require.filter(() => ({ quote: { not: '' } })) },
            first: part.implement(owner),
            second: part.implement(owner),
        }),
    }
}
