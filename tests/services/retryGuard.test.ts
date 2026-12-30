import { createTestUser } from 'tests/users'
import { apiHandler } from '@/api/apiHandler'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { actOf, forgetOldActs, retryGuardKeptMs, runOnce } from '@/services/retryGuard'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation, isPrismaClient } from '@/services/serviceOperation'
import { userPrivateSelection } from '@/services/users/constants'
import { Prisma } from '@/prisma-generated-pn-types'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { z } from 'zod'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

const mockActionSession: { current: AnySession } = { current: Session.empty() }

// An action reads the session of the request, which is the test's here. The action is imported after the mock,
// since an import at the top is run before it.
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockActionSession.current) },
}))
const loadingActions = import('@/lib/capabilities/makeAction')

const said = z.object({
    id: z.number(),
    quote: z.string(),
    timesSaid: z.number(),
    note: z.string().nullable(),
    lines: z.array(z.object({ number: z.number(), words: z.array(z.string()) })),
})

const contract = defineContract('retryGuardTest', {
    create: {
        data: z.object({ quote: z.string() }),
        authorizer: Require.permission('BULSHIT_WRITE'),
        retryGuard: true,
        result: said,
    },
    createElsewhere: {
        data: z.object({ quote: z.string() }),
        authorizer: Require.permission('BULSHIT_WRITE'),
        retryGuard: true,
        result: said,
    },
    plain: { data: z.object({ quote: z.string() }), authorizer: Require.permission('BULSHIT_WRITE') },
})

/** The user every act is said by, whoever asks for it, so the acts are counted by their quote alone. */
let posterId: number

const pending: { failNext: boolean, holdNext?: { entered: () => void, released: Promise<void> } } = { failNext: false }

const operations = {
    create: defineOperation(contract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ data, prisma: tx }) => say(tx, data),
    }),
    createElsewhere: defineOperation(contract.createElsewhere, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ data, prisma: tx }) => say(tx, data),
    }),
    plain: defineOperation(contract.plain, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ data, prisma: tx }) => say(tx, data),
    }),
}

let userA: Awaited<ReturnType<typeof readUser>>
let userB: Awaited<ReturnType<typeof readUser>>

beforeAll(async () => {
    posterId = (await createTestUser('retryguardposter')).id
    userA = await readUser((await createTestUser('retryguarda')).id)
    userB = await readUser((await createTestUser('retryguardb')).id)
})

const sessionOf = (user: typeof userA, permissions: Permission[] = ['BULSHIT_WRITE']) =>
    Session.fromJsObject({ user, permissions, memberships: [] })
const visitor = Session.fromJsObject({ user: null, permissions: ['BULSHIT_WRITE'], memberships: [] })
const kiosk = Session.fromJsObject({ user: null, permissions: ['BULSHIT_WRITE'], memberships: [], apiKeyId: 1 })
const companyUser = Session.fromJsObject({
    user: null,
    companyUser: {
        id: 1,
        email: 'bedrift@example.com',
        firstname: 'Bedrift',
        lastname: 'Bruker',
        admin: false,
        company: { id: 1, name: 'Bedrift' },
    },
    permissions: ['BULSHIT_WRITE'],
    memberships: [],
})

const create = (quote: string, retryKey: unknown, session: AnySession = sessionOf(userA)) =>
    operations.create<'UNSAFE'>({ data: { quote }, session, retryKey })

const timesSaid = (quote: string) => prisma.bulshit.count({ where: { quote } })

const keyOf = (name: string) => `${name}-${'k'.repeat(16)}`

describe('an operation guarded against retries', () => {
    test('the same key twice in sequence acts once and answers the same both times', async () => {
        const first = await create('in sequence', keyOf('sequence'))
        const second = await create('in sequence', keyOf('sequence'))

        expect(second).toEqual(first)
        expect(await timesSaid('in sequence')).toBe(1)
    })

    test('the same key twice at once acts once, the second waiting for the first', async () => {
        const hold = holdNextAct()
        const first = create('at once', keyOf('at-once'))
        await hold.entered
        const second = create('at once', keyOf('at-once'))
        const secondSettled = settled(second)
        await new Promise(resolve => setTimeout(resolve, 1000))
        expect(secondSettled()).toBe(false)

        hold.release()
        const [firstGiven, secondGiven] = await Promise.all([first, second])

        expect(secondGiven).toEqual(firstGiven)
        expect(await timesSaid('at once')).toBe(1)
    })

    test('another caller with the same key acts on its own, a user, a company user and an API key alike', async () => {
        const key = keyOf('callers')
        const given = await Promise.all([userA, userB].map(user => create('callers', key, sessionOf(user))))
        given.push(await create('callers', key, companyUser), await create('callers', key, kiosk))

        expect(new Set(given.map(({ id }) => id)).size).toBe(4)
        expect(await timesSaid('callers')).toBe(4)
    })

    test('the same key under another operation acts on its own', async () => {
        const first = await create('elsewhere', keyOf('elsewhere'))
        const other = await operations.createElsewhere<'UNSAFE'>({
            data: { quote: 'elsewhere' },
            session: sessionOf(userA),
            retryKey: keyOf('elsewhere'),
        })

        expect(other.id).not.toBe(first.id)
        expect(await timesSaid('elsewhere')).toBe(2)
    })

    test('the same key with other input is refused as a duplicate, and nothing is done', async () => {
        await create('first input', keyOf('other-input'))

        await expect(create('second input', keyOf('other-input'))).rejects.toThrow(new Smorekopp('DUPLICATE'))
        expect(await timesSaid('second input')).toBe(0)
    })

    test('a first try that fails keeps nothing, so the same key acts once it can', async () => {
        pending.failNext = true
        await expect(create('fails first', keyOf('fails-first'))).rejects.toThrow(new Smorekopp('BAD DATA'))
        expect(await timesSaid('fails first')).toBe(0)

        await create('fails first', keyOf('fails-first'))
        await create('fails first', keyOf('fails-first'))
        expect(await timesSaid('fails first')).toBe(1)
    })

    test('the same key twice runs an owner\'s afterRun once, and again only after a try it failed', async () => {
        const part = defineSubContract('retryGuardTestPart', { create: { data: z.object({ quote: z.string() }) } })
        const owner = defineContract('retryGuardTestOwner', {
            create: part.create.implement({
                authorizer: Require.permission('BULSHIT_WRITE'),
                retryGuard: true,
                result: said,
            }),
        })
        const afterRun = jest.fn<() => void>().mockImplementationOnce(() => {
            throw new Smorekopp('BAD DATA')
        })
        const owned = defineSubOperation(part.create, {
            read: false,
            transaction: 'RUNS_IN',
            operation: ({ data, prisma: tx }) => say(tx, data),
        }).implement(owner.create, { ownershipCheck: () => true, afterRun })
        const send = () => owned<'UNSAFE'>({
            data: { quote: 'after run' }, session: sessionOf(userA), retryKey: keyOf('after-run'),
        })

        await expect(send()).rejects.toThrow(new Smorekopp('BAD DATA'))
        expect(await timesSaid('after run')).toBe(0)

        const first = await send()
        expect(await send()).toEqual(first)
        expect(await timesSaid('after run')).toBe(1)
        expect(afterRun).toHaveBeenCalledTimes(2)
    })

    test('what an operation does before its transaction is outside it, and is not done again for an act done', async () => {
        const part = defineSubContract('retryGuardTestPrepared', { create: { data: z.object({ quote: z.string() }) } })
        const owner = defineContract('retryGuardTestPreparedOwner', {
            create: part.create.implement({
                authorizer: Require.permission('BULSHIT_WRITE'),
                retryGuard: true,
                result: said,
            }),
        })
        const prepared = jest.fn<(outside: boolean) => void>()
        const owned = defineSubOperation(part.create, {
            read: false,
            transaction: 'RUNS_IN',
            beforeTransaction: ({ data, prisma: client }) => {
                prepared(isPrismaClient(client))
                return `${data.quote}, prepared`
            },
            operation: ({ prisma: tx, prepared: quote }) => say(tx, { quote }),
        }).implement(owner.create, { ownershipCheck: () => true })
        const send = (session: AnySession = sessionOf(userA)) => owned<'UNSAFE'>({
            data: { quote: 'slow' }, session, retryKey: keyOf('prepared'),
        })

        await expect(send(sessionOf(userA, []))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(prepared).not.toHaveBeenCalled()

        pending.failNext = true
        await expect(send()).rejects.toThrow(new Smorekopp('BAD DATA'))
        const first = await send()
        expect(await send()).toEqual(first)

        expect(prepared.mock.calls).toEqual([[true], [true]])
        expect(await timesSaid('slow, prepared')).toBe(1)
        await expect(send(sessionOf(userA, []))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
    })

    test('two tries at once of an act with work before its transaction act once', async () => {
        const part = defineSubContract('retryGuardTestAtOnce', { create: { data: z.object({ quote: z.string() }) } })
        const owner = defineContract('retryGuardTestAtOnceOwner', {
            create: part.create.implement({
                authorizer: Require.permission('BULSHIT_WRITE'),
                retryGuard: true,
                result: said,
            }),
        })
        const bothPrepared = { count: 0, release: () => {} }
        const released = new Promise<void>(resolve => {
            bothPrepared.release = resolve
        })
        const owned = defineSubOperation(part.create, {
            read: false,
            transaction: 'RUNS_IN',
            beforeTransaction: async () => {
                bothPrepared.count += 1
                if (bothPrepared.count === 2) bothPrepared.release()
                await released
            },
            operation: ({ prisma: tx, data }) => say(tx, data),
        }).implement(owner.create, { ownershipCheck: () => true })
        const send = () => owned<'UNSAFE'>({
            data: { quote: 'both prepared' }, session: sessionOf(userA), retryKey: keyOf('both-prepared'),
        })

        const [first, second] = await Promise.all([send(), send()])
        expect(second).toEqual(first)
        expect(await timesSaid('both prepared')).toBe(1)
    })

    test('a kept result is given only to one who still passes the authorizer', async () => {
        await create('rule', keyOf('rule'))

        await expect(create('rule', keyOf('rule'), sessionOf(userA, []))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
    })

    test('a call with no key, and a visitor\'s with one, run as before', async () => {
        await create('no key', undefined)
        await create('no key', undefined)
        await create('visitor', keyOf('visitor'), visitor)
        await create('visitor', keyOf('visitor'), visitor)

        expect(await timesSaid('no key')).toBe(2)
        expect(await timesSaid('visitor')).toBe(2)
        expect(await prisma.retryGuard.count({ where: { key: keyOf('visitor') } })).toBe(0)
    })

    test('a key of a bad shape is refused by a guarded operation and never looked at by another', async () => {
        await expect(create('bad key', 'short')).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        await expect(create('bad key', 42)).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        await operations.plain<'UNSAFE'>({ data: { quote: 'bad key' }, session: sessionOf(userA), retryKey: 'short' })

        expect(await timesSaid('bad key')).toBe(1)
    })
})

describe('the wait of a second try', () => {
    test('a second try waits as long as the first holds, past its timeout, is refused, and a third gets it', async () => {
        const act = actOf('retryGuardTest.create', sessionOf(userA), keyOf('outwaited'), { data: { quote: 'outwaited' } })
        if (act === undefined) throw new Error('The act of a user with a key is guarded.')
        let entered = () => {}
        const inFirst = new Promise<void>(resolve => {
            entered = resolve
        })
        const kept = { id: 1, quote: 'outwaited', timesSaid: 1, note: null, lines: [] }
        // The first holds its claim for 8 s, longer than a transaction of the layer may last, which only a timeout
        // of its own lets it do.
        const first = prisma.$transaction(tx => runOnce(tx, act, said, async () => {
            entered()
            await new Promise(resolve => setTimeout(resolve, 8000))
            return kept
        }), { timeout: 30_000 })
        await inFirst

        const startedAt = Date.now()
        const outcome = await create('outwaited', keyOf('outwaited')).catch((error: unknown) => error)
        const waitedMs = Date.now() - startedAt
        await first

        expect(outcome).toMatchObject({
            errorCode: 'SERVER ERROR',
            errors: [{ message: 'Operasjonen tok for lang tid. Prøv igjen.' }],
        })
        expect(waitedMs).toBeGreaterThanOrEqual(7500)
        expect(await create('outwaited', keyOf('outwaited'))).toEqual(kept)
    }, 30_000)

    test('a first try that outlasts its transaction rolls back its claim, so a second acts, once', async () => {
        const hold = holdNextAct()
        const first = create('outlasted', keyOf('outlasted')).catch((error: unknown) => error)
        await hold.entered
        await new Promise(resolve => setTimeout(resolve, 2500))
        const secondGiven = await create('outlasted', keyOf('outlasted'))
        hold.release()

        expect(await first).toMatchObject({ errorCode: 'SERVER ERROR' })
        expect(await create('outlasted', keyOf('outlasted'))).toEqual(secondGiven)
        expect(await timesSaid('outlasted')).toBe(1)
    }, 30_000)
})

describe('what is kept of a result', () => {
    test('plain data reads back as it was given: numbers, strings, null and nested lists', async () => {
        const given = await create('read back', keyOf('read-back'))
        const { result } = await prisma.retryGuard.findFirstOrThrow({ where: { key: keyOf('read-back') } })

        expect(given.lines).toEqual([{ number: 1.5, words: ['en', 'to'] }, { number: -2, words: [] }])
        expect(given.note).toBeNull()
        expect(result).toEqual(given)
        expect(await create('read back', keyOf('read-back'))).toEqual(given)
    })

    test.each([
        ['a Date', z.object({ at: z.date() }), { at: new Date() }],
        ['a key given as undefined', z.object({ at: z.string().optional() }), { at: undefined }],
        ['a bigint', z.object({ amount: z.bigint() }), { amount: BigInt(10) }],
        ['a Decimal', z.object({ amount: z.instanceof(Prisma.Decimal) }), { amount: new Prisma.Decimal('10.50') }],
    ])('%s fails the first try and keeps nothing', async (_, schema: z.ZodType<unknown, z.ZodTypeDef, unknown>, value) => {
        const act = actOf('retryGuardTest.unkept', sessionOf(userA), keyOf('unkept'), { data: {} })
        if (act === undefined) throw new Error('The act of a user with a key is guarded.')

        await expect(prisma.$transaction(tx => runOnce(tx, act, schema, () => Promise.resolve(value))))
            .rejects.toThrow(new Smorekopp('SERVER ERROR'))
        expect(await prisma.retryGuard.count({ where: { operation: 'retryGuardTest.unkept' } })).toBe(0)
    })
})

describe('forgetting', () => {
    test('old acts are forgotten and recent ones kept', async () => {
        const at = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000)
        const act = { operation: 'retryGuardTest.forget', caller: 'user:1', input: '', result: {} }
        await prisma.retryGuard.createMany({
            data: [
                { ...act, key: keyOf('old'), createdAt: at(25) },
                { ...act, key: keyOf('recent'), createdAt: at(23) },
            ],
        })

        await forgetOldActs()

        const left = await prisma.retryGuard.findMany({ where: { operation: act.operation }, select: { key: true } })
        expect(left).toEqual([{ key: keyOf('recent') }])
        expect(retryGuardKeptMs).toBe(24 * 60 * 60 * 1000)
    })
})

describe('the callers that pass a key', () => {
    test('an action of a guarded operation refuses a call with no key, and passes one on', async () => {
        mockActionSession.current = sessionOf(userA)
        const action = (await loadingActions).makeAction(operations.create)

        expect(await action({ data: { quote: 'action' } })).toMatchObject({ success: false, errorCode: 'BAD PARAMETERS' })
        const first = await action({ data: { quote: 'action' }, retryKey: keyOf('action') })
        const second = await action({ data: { quote: 'action' }, retryKey: keyOf('action') })

        expect(second).toEqual(first)
        expect(await timesSaid('action')).toBe(1)
    })

    test('an action of a guarded operation leaves a visitor with no key to the authorizer', async () => {
        mockActionSession.current = Session.empty()
        const action = (await loadingActions).makeAction(operations.create)

        expect(await action({ data: { quote: 'visitor action' } })).toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        expect(await timesSaid('visitor action')).toBe(0)
    })

    test('an action of an unguarded operation runs as before, with or without a key', async () => {
        mockActionSession.current = sessionOf(userA)
        const action = (await loadingActions).makeAction(operations.plain)

        await action({ data: { quote: 'plain action' } })
        await action({ data: { quote: 'plain action' }, retryKey: keyOf('plain-action') })

        expect(await timesSaid('plain action')).toBe(2)
    })

    test('a route guards a call by its Idempotency-Key header, and runs one without it unguarded', async () => {
        const handler = apiHandler({ serviceOperation: operations.create, session: () => Promise.resolve(kiosk) })
        const post = (quote: string, key?: string) => handler(new Request('https://omega.ntnu.no/api/v1/test', {
            method: 'POST',
            body: JSON.stringify({ quote }),
            headers: key ? { 'Idempotency-Key': key } : {},
        }))

        const first = await post('route', keyOf('route'))
        const second = await post('route', keyOf('route'))
        expect(await second.json()).toEqual(await first.json())
        expect(await timesSaid('route')).toBe(1)

        expect((await post('other route', keyOf('route'))).status).toBe(409)
        expect((await post('route', 'short')).status).toBe(400)

        await post('no header')
        await post('no header')
        expect(await timesSaid('no header')).toBe(2)
    })
})

/** Writes the quote and gives it with how often it has been said, and what the first users' results hold besides. */
async function say(tx: Prisma.TransactionClient, { quote }: { quote: string }) {
    const written = await tx.bulshit.create({ data: { quote, bulshitPosterId: posterId } })
    if (pending.failNext) {
        pending.failNext = false
        throw new Smorekopp('BAD DATA', 'Refused after the write.')
    }
    const hold = pending.holdNext
    pending.holdNext = undefined
    if (hold) {
        hold.entered()
        await hold.released
    }
    return {
        id: written.id,
        quote,
        timesSaid: await tx.bulshit.count({ where: { quote } }),
        note: null,
        lines: [{ number: 1.5, words: ['en', 'to'] }, { number: -2, words: [] }],
    }
}

/** Holds the next act in its body, with its claim and its write, until released. */
function holdNextAct() {
    let entered = () => {}
    const inBody = new Promise<void>(resolve => {
        entered = resolve
    })
    let release = () => {}
    const released = new Promise<void>(resolve => {
        release = resolve
    })
    pending.holdNext = { entered, released }
    return { entered: inBody, release }
}

function settled(promise: Promise<unknown>) {
    let done = false
    promise.then(() => {
        done = true
    }, () => {
        done = true
    })
    return () => done
}

function readUser(id: number) {
    return prisma.user.findUniqueOrThrow({ where: { id }, select: userPrivateSelection })
}
