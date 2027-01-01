import { inRender } from 'tests/app/serverRender'
import { insertTestUser } from 'tests/users'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { LocalCache } from '@/lib/localCache'
import { prisma } from '@/prisma-pn-client-instance'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { defineForward, defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { z } from 'zod'
import type { SessionMaybeUser } from '@/auth/session/Session'

const thing = z.object({ id: z.number(), filter: z.object({ tag: z.string(), limit: z.number() }).optional() })
const readers = Require.permission('USERS_USE')

const partContract = defineSubContract('localCacheTestPart', {
    read: { params: thing },
    readAndRepair: {},
    write: { params: thing },
})
const contract = defineContract('localCacheTest', {
    read: { params: thing, authorizer: readers.custom<{ asked: true }>(({ asked }) => asked) },
    readOther: { params: thing, authorizer: Require.nothing() },
    readThroughOthers: { params: thing, authorizer: Require.nothing() },
    readSlowly: { authorizer: Require.nothing() },
    forward: { params: thing, authorizer: Require.nothing() },
    write: { params: thing, authorizer: Require.nothing() },
    writeSlowly: { authorizer: Require.nothing() },
    writeInOwnTransaction: { params: thing, authorizer: Require.nothing() },
    writeInOpenedTransaction: { params: thing, authorizer: Require.nothing() },
    writeThroughOthers: { params: thing, authorizer: Require.nothing() },
    writeAndFail: { params: thing, authorizer: Require.nothing() },
    part: partContract.implement({
        implementationParams: z.object({ ownerId: z.number() }),
        authorizers: { read: Require.nothing(), readAndRepair: Require.nothing(), write: Require.nothing() },
    }),
})

const authorizerRuns = jest.fn()
const ownershipChecks = jest.fn()
const runs = jest.fn()
let stored = 0

const readBody = () => {
    runs()
    return { stored }
}
const writeBody = () => {
    stored++
}

const read = defineOperation(contract.read, {
    read: true,
    authorizerData: () => {
        authorizerRuns()
        return { asked: true as const }
    },
    operation: readBody,
})
const readPart = defineSubOperation(partContract.read, { read: true, operation: readBody })
const readOwnedPart = readPart.implement(contract.part.read, {
    ownershipCheck: () => {
        ownershipChecks()
        return true
    },
})

const write = defineOperation(contract.write, { read: false, operation: writeBody })
const writePart = defineSubOperation(partContract.write, { read: false, operation: writeBody })
const writeOwnedPart = writePart.implement(contract.part.write, { ownershipCheck: () => true })
const writeThroughOthers = defineOperation(contract.writeThroughOthers, {
    read: false,
    operation: ({ params, caller }) => defineOperation(contract.writeThroughOthers, {
        read: false,
        operation: () => writePart.internalCall({ params }),
    })({ params, caller }),
})

const reader = Session.fromDefaultPermissions(['USERS_USE'])
const visitor = Session.empty()
const params = { id: 1 }
const readOnce = () => read({ params, session: reader })
const unauthenticated = { errorCode: 'UNAUTHENTICATED' }

/** Runs the callback with the local cache of a render of its own in force. */
const withCache = (callback: () => Promise<unknown>) => inRender(() => LocalCache.forRender().during(callback))

beforeEach(() => {
    stored = 0
    for (const calls of [authorizerRuns, ownershipChecks, runs]) calls.mockClear()
})

describe('a read', () => {
    test('runs once, its authorizer too, for calls that are equal by value, and again for other params', () => (
        withCache(async () => {
            const first = await read({ params: { id: 1, filter: { tag: 'a', limit: 5 } }, session: reader })
            const second = await read({
                params: { filter: { limit: 5, tag: 'a' }, id: 1 },
                session: Session.fromDefaultPermissions(['USERS_USE']),
            })
            expect(second).toBe(first)
            expect(runs).toHaveBeenCalledTimes(1)
            expect(authorizerRuns).toHaveBeenCalledTimes(1)

            await read({ params: { id: 1, filter: { tag: 'b', limit: 5 } }, session: reader })
            await readOnce()
            await read({ params: { id: 2 }, session: reader })
            expect(runs).toHaveBeenCalledTimes(4)
        })
    ))

    test('runs once for calls made at the same time', async () => {
        await withCache(() => Promise.all([1, 2, 3].map(readOnce)))
        expect(runs).toHaveBeenCalledTimes(1)
    })

    test('runs every time in a render where no cache is in force, also beside one that was', async () => {
        await inRender(async () => {
            await LocalCache.forRender().during(readOnce)
            await readOnce()
            await readOnce()
        })
        expect(runs).toHaveBeenCalledTimes(3)
    })

    test('is never given the answer of another operation', () => {
        const readOther = defineOperation(contract.readOther, { read: true, operation: () => 'another thing' })

        return withCache(async () => {
            expect(await readOnce()).toEqual({ stored: 0 })
            expect(await readOther({ params, session: reader })).toBe('another thing')
        })
    })

    test('is refused again without its authorizer running again', async () => {
        await withCache(async () => {
            await expect(read({ params, session: visitor })).rejects.toMatchObject(unauthenticated)
            await expect(read({ params, session: visitor })).rejects.toMatchObject(unauthenticated)
        })

        expect(authorizerRuns).toHaveBeenCalledTimes(1)
        expect(runs).not.toHaveBeenCalled()
    })

    test('that another read calls is remembered too', async () => {
        const readThroughOthers = defineOperation(contract.readThroughOthers, {
            read: true,
            operation: async () => [await read.internalCall({ params }), await read.internalCall({ params })],
        })

        await withCache(async () => {
            await readThroughOthers({ params, session: visitor })
            await read.internalCall({ params })
        })

        expect(runs).toHaveBeenCalledTimes(1)
    })
})

describe('an answer and whom it was read for', () => {
    const usernames = ['local-cache-anne', 'local-cache-berit']

    afterAll(async () => {
        await prisma.user.deleteMany({ where: { username: { in: usernames } } })
    })

    const companyUser = {
        id: 1,
        email: 'kari@bedrift.no',
        firstname: 'Kari',
        lastname: 'Nordmann',
        admin: false,
        company: { id: 1, name: 'Bedrift' },
    }

    test('a session that differs in anything is never given it, and one that is equal is', async () => {
        const [anne, berit] = await Promise.all(usernames.map(username => insertTestUser(username)))
        const permissions: SessionMaybeUser['permissions'] = ['USERS_USE']
        const membership = { groupId: 1, order: 1, admin: false, active: true, title: 'Medlem', userId: anne.id }
        const sessions: SessionMaybeUser[] = [
            { user: null, permissions, memberships: [] },
            { user: null, permissions: [...permissions, 'USERS_ADMIN'], memberships: [] },
            { user: null, permissions, memberships: [], apiKeyId: 1 },
            { user: null, permissions, memberships: [], apiKeyId: 2 },
            { user: null, companyUser, permissions, memberships: [] },
            { user: null, companyUser: { ...companyUser, admin: true }, permissions, memberships: [] },
            { user: null, companyUser: { ...companyUser, id: 2 }, permissions, memberships: [] },
            { user: anne, permissions, memberships: [] },
            { user: berit, permissions, memberships: [] },
            { user: anne, permissions, memberships: [membership] },
            { user: anne, permissions, memberships: [{ ...membership, admin: true }] },
        ]
        const readAsEach = async () => {
            for (const session of sessions) {
                await read({ params, session: Session.fromJsObject({ ...session, permissions: [...session.permissions] }) })
            }
        }

        await withCache(async () => {
            await readAsEach()
            expect(runs).toHaveBeenCalledTimes(sessions.length)
            await readAsEach()
            expect(runs).toHaveBeenCalledTimes(sessions.length)
        })
    })

    test('a session is not given what an internal call read, nor an internal call what a session was refused', async () => {
        await withCache(async () => {
            await read.internalCall({ params })
            await expect(read({ params, session: visitor })).rejects.toMatchObject(unauthenticated)
        })
        await withCache(async () => {
            await expect(read({ params, session: visitor })).rejects.toMatchObject(unauthenticated)
            await expect(read.internalCall({ params })).resolves.toEqual({ stored: 0 })
        })
    })
})

test('a sub-operation is remembered by its internal calls, apart from those of an owner, whose check runs once', () => {
    const implementationParams = { ownerId: 1 }

    return withCache(async () => {
        expect(await readPart.internalCall({ params })).toBe(await readPart.internalCall({ params }))
        expect(runs).toHaveBeenCalledTimes(1)

        await readOwnedPart({ params, implementationParams, session: visitor })
        await readOwnedPart({ params, implementationParams, session: visitor })
        expect(runs).toHaveBeenCalledTimes(2)
        expect(ownershipChecks).toHaveBeenCalledTimes(1)

        await readOwnedPart({ params, implementationParams: { ownerId: 2 }, session: visitor })
        expect(ownershipChecks).toHaveBeenCalledTimes(2)
    })
})

test('a read in a transaction is neither remembered nor answered with what was, given the client or inheriting it', () => {
    const readThroughOthers = defineOperation(contract.readThroughOthers, {
        read: true,
        operation: () => read.internalCall({ params }),
    })

    return withCache(async () => {
        await readOnce()
        await prisma.$transaction(async tx => {
            await read({ params, session: reader, prisma: tx })
            await read({ params, session: reader, prisma: tx })
        })
        expect(runs).toHaveBeenCalledTimes(3)

        await read.internalCall({ params })
        await prisma.$transaction(tx => readThroughOthers.internalCall({ params, prisma: tx }))
        expect(runs).toHaveBeenCalledTimes(5)

        await readOnce()
        await read.internalCall({ params })
        expect(runs).toHaveBeenCalledTimes(5)
    })
})

test('a read given another root client than the app\'s own is neither remembered nor answered with what was', () => {
    const another = new Proxy(prisma, {})
    const readsFromAnother = defineOperation(contract.readOther, {
        read: true,
        operation: ({ prisma: client }) => {
            runs()
            return client === another
        },
    })
    const readThroughOthers = defineOperation(contract.readThroughOthers, {
        read: true,
        operation: () => readsFromAnother.internalCall({ params }),
    })

    return withCache(async () => {
        expect(await readsFromAnother.internalCall({ params })).toBe(false)
        expect(await readsFromAnother.internalCall({ params, prisma: another })).toBe(true)
        expect(await readThroughOthers.internalCall({ params, prisma: another })).toBe(true)
        expect(runs).toHaveBeenCalledTimes(3)

        expect(await readsFromAnother.internalCall({ params })).toBe(false)
        expect(runs).toHaveBeenCalledTimes(3)
    })
})

describe('what is no read', () => {
    const writes: [string, () => Promise<unknown>][] = [
        ['an operation', () => write({ params, session: visitor })],
        ['an internal call', () => write.internalCall({ params })],
        ['a sub-operation', () => writePart.internalCall({ params })],
        ['an owner\'s implementation of one', () => writeOwnedPart({
            params,
            implementationParams: { ownerId: 1 },
            session: visitor,
        })],
        ['an operation in a transaction of its own', () => defineOperation(contract.writeInOwnTransaction, {
            transaction: 'RUNS_IN',
            read: false,
            operation: writeBody,
        })({ params, session: visitor })],
        ['a call in a transaction the operation opened', () => defineOperation(contract.writeInOpenedTransaction, {
            transaction: 'OPENS',
            read: false,
            operation: ({ prisma: client }) => client.$transaction(tx => writePart.internalCall({ params, prisma: tx })),
        })({ params, session: visitor })],
        ['a call handed a transaction', () => prisma.$transaction(tx => writePart.internalCall({ params, prisma: tx }))],
        ['a call three deep', () => writeThroughOthers({ params, session: visitor })],
        ['an operation that throws after it wrote', () => expect(defineOperation(contract.writeAndFail, {
            read: false,
            operation: () => {
                writeBody()
                throw new Error('Too late')
            },
        })({ params, session: visitor })).rejects.toMatchObject({ errorCode: 'UNKNOWN ERROR' })],
    ]

    test.each(writes)('makes what is read after it what was written: %s', async (_, writeSomehow) => {
        await withCache(async () => {
            expect(await readOnce()).toEqual({ stored: 0 })
            await writeSomehow()
            expect(await readOnce()).toEqual({ stored: 1 })
            expect(await readOnce()).toEqual({ stored: 1 })
        })
        expect(runs).toHaveBeenCalledTimes(2)
    })

    test('reads what it wrote, and is run every time', () => {
        const writeAndRead = defineOperation(contract.writeThroughOthers, {
            read: false,
            operation: async () => {
                const before = await read.internalCall({ params })
                writeBody()
                return [before, await read.internalCall({ params })]
            },
        })

        return withCache(async () => {
            expect(await writeAndRead({ params, session: visitor })).toEqual([{ stored: 0 }, { stored: 1 }])
            expect(await writeAndRead({ params, session: visitor })).toEqual([{ stored: 1 }, { stored: 2 }])
        })
    })

    test('makes a read under way when it ends no answer to a later call', () => {
        const { readSlowly, open } = readThatWaits()

        return withCache(async () => {
            const underWay = readSlowly({ session: visitor })
            await write({ params, session: visitor })
            const after = readSlowly({ session: visitor })
            open()
            expect(await Promise.all([underWay, after])).toEqual([0, 1])
        })
    })

    test('makes a read under way when it ends no answer to a call made once that read has ended', () => {
        const { readSlowly, open } = readThatWaits()

        return withCache(async () => {
            const underWay = readSlowly({ session: visitor })
            await write({ params, session: visitor })
            open()
            expect(await underWay).toBe(0)
            expect(await readSlowly({ session: visitor })).toBe(1)
        })
    })

    test('makes what was read while it was under way forgotten when it ends', () => {
        const { promise: started, resolve: start } = Promise.withResolvers<void>()
        const { promise: opened, resolve: open } = Promise.withResolvers<void>()
        const writeSlowly = defineOperation(contract.writeSlowly, {
            read: false,
            operation: async () => {
                start()
                await opened
                writeBody()
            },
        })

        return withCache(async () => {
            const underWay = writeSlowly({ session: visitor })
            await started
            expect(await readOnce()).toEqual({ stored: 0 })
            open()
            await underWay
            expect(await readOnce()).toEqual({ stored: 1 })
        })
    })
})

test('a read that repairs makes the cache forget when it does, and only then', () => {
    let missing = false
    const readAndRepair = defineSubOperation(partContract.readAndRepair, {
        read: true,
        operation: async () => {
            if (missing) await writePart.internalCall({ params })
            missing = false
            return 'as it should be'
        },
    })

    return withCache(async () => {
        await readOnce()
        await readAndRepair.internalCall({})
        await readOnce()
        expect(runs).toHaveBeenCalledTimes(1)

        await write({ params, session: visitor })
        missing = true
        expect(await readOnce()).toEqual({ stored: 1 })
        await readAndRepair.internalCall({})
        expect(await readOnce()).toEqual({ stored: 2 })
        await readAndRepair.internalCall({})
        await readOnce()
        expect(runs).toHaveBeenCalledTimes(3)
    })
})

describe('a forward', () => {
    const forwardRuns = jest.fn()
    const forward = defineForward(contract.forward, {
        forward: ({ params: asked, enter }) => {
            forwardRuns()
            return enter(read, { params: asked })
        },
    })
    beforeEach(() => {
        forwardRuns.mockClear()
    })

    test('makes the cache forget nothing, and what it enters is remembered with what is called without it', async () => {
        await withCache(async () => {
            const answer = await readOnce()
            expect(await forward({ params, session: reader })).toBe(answer)
            expect(await readOnce()).toBe(answer)
            await forward({ params, session: reader })
        })
        expect(runs).toHaveBeenCalledTimes(1)
        expect(forwardRuns).toHaveBeenCalledTimes(1)
    })

    test('is another answer for another session and for an internal call', () => withCache(async () => {
        await expect(forward.internalCall({ params })).resolves.toEqual({ stored: 0 })
        await expect(forward({ params, session: visitor })).rejects.toMatchObject(unauthenticated)
        await expect(forward({ params, session: reader })).resolves.toEqual({ stored: 0 })
    }))

    test('around reads gives what was written since', () => withCache(async () => {
        expect(await forward({ params, session: reader })).toEqual({ stored: 0 })
        await write({ params, session: visitor })
        expect(await forward({ params, session: reader })).toEqual({ stored: 1 })
    }))
})

/** A read of what is stored when it is called, which answers only once it is opened. */
function readThatWaits() {
    const { promise: opened, resolve: open } = Promise.withResolvers<void>()
    const readSlowly = defineOperation(contract.readSlowly, {
        read: true,
        operation: async () => {
            const before = stored
            await opened
            return before
        },
    })
    return { readSlowly, open }
}
