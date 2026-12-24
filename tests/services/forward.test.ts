import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { defineForward, defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { prisma } from '@/prisma-pn-client-instance'
import { testSession } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import { z } from 'zod'

const admin = testSession({ permissions: ['LEDGER_ADMIN'] })
const companyUser = Session.fromJsObject({
    user: null,
    companyUser: {
        id: 1, email: 'kontakt@bedrift.no', firstname: 'Kari', lastname: 'Kontakt', admin: true,
        company: { id: 1, name: 'Bedrift' },
    },
    memberships: [],
    permissions: [],
})
const visitor = Session.empty()
const refused = { errorCode: 'UNAUTHENTICATED' }

const contract = defineContract('forwardTest', {
    forAdmins: { authorizer: Require.permission('LEDGER_ADMIN') },
    forCompanyUsers: { authorizer: Require.companyUser() },
    forAll: { authorizer: Require.nothing() },
    filtered: {
        params: z.object({ shout: z.boolean() }),
        authorizer: Require.filter(({ session }) => ({ holds: session.permissions.length })),
    },
    whereLicensed: { authorizer: Require.custom<{ licensed: boolean }>(({ licensed }) => licensed) },
    writes: { authorizer: Require.nothing() },
    enters: { authorizer: Require.nothing() },
    entersForAdmins: { authorizer: Require.permission('LEDGER_ADMIN') },
    narrowed: { params: z.object({ number: z.number() }), authorizer: Require.permission('LEDGER_ADMIN') },
    entersForward: { authorizer: Require.nothing() },
    handsCallerOn: { authorizer: Require.nothing() },
})
const internalContract = defineSubContract('forwardTestInternal', { entersForward: {} })

const bodiesRun: string[] = []
const forAdmins = defineOperation(contract.forAdmins, {
    read: true,
    operation: () => {
        bodiesRun.push('forAdmins')
        return 'for admins'
    },
})
const forCompanyUsers = defineOperation(contract.forCompanyUsers, { read: true, operation: () => 'for company users' })
const forAll = defineOperation(contract.forAll, { read: true, operation: () => 'for all' })
const filtered = defineOperation(contract.filtered, {
    read: true,
    operation: ({ params }, filter: { holds: number } | undefined) => ({ shout: params.shout, filter }),
})
const whereLicensed = defineOperation(contract.whereLicensed, {
    read: true,
    authorizerData: async ({ prisma: client }) => ({
        licensed: await client.license.count({ where: { name: 'forwardTest' } }) > 0,
    }),
    operation: () => 'where licensed',
})
const writes = defineOperation(contract.writes, {
    read: false,
    operation: () => {
        bodiesRun.push('writes')
        return 'written'
    },
})

const entersForAdmins = defineForward(contract.enters, { forward: ({ enter }) => enter(forAdmins, {}) })

/** Makes a call the compiler refuses. */
const slipped = async (call: (...args: never[]) => unknown, ...args: unknown[]) => {
    const answer: unknown = await Reflect.apply(call, undefined, args)
    return answer
}

describe('a forward', () => {
    describe('entered with a session', () => {
        test('enters with that session, so the authorizer of the part judges it', async () => {
            await expect(entersForAdmins({ session: admin })).resolves.toBe('for admins')
            await expect(entersForAdmins({ session: visitor })).rejects.toMatchObject(refused)
        })

        test('has the part handed the filter its own authorizer makes of that session', async () => {
            const entersFiltered = defineForward(contract.enters, {
                forward: ({ enter }) => enter(filtered, { params: { shout: true } }),
            })
            await expect(entersFiltered({ session: admin })).resolves.toEqual({ shout: true, filter: { holds: 1 } })
            await expect(entersFiltered({ session: visitor })).resolves.toEqual({ shout: true, filter: { holds: 0 } })
            await expect(entersFiltered.internalCall({})).resolves.toEqual({ shout: true, filter: undefined })
        })

        test('is first judged by the authorizer of its own entry', async () => {
            const guarded = defineForward(contract.entersForAdmins, { forward: ({ enter }) => enter(forAll, {}) })
            await expect(guarded({ session: admin })).resolves.toBe('for all')
            await expect(guarded({ session: visitor })).rejects.toMatchObject(refused)
        })

        test('two entered at once, one inside the other, each enter for their own', async () => {
            const around = (inside: () => Promise<unknown>) => defineForward(contract.enters, {
                forward: async ({ enter, mayEnter }) => {
                    await inside()
                    return [await mayEnter(forAdmins), await enter(forAdmins, {})]
                },
            })
            const aroundVisitor = around(() => expect(entersForAdmins({ session: visitor })).rejects.toMatchObject(refused))
            await expect(aroundVisitor({ session: admin })).resolves.toEqual([true, 'for admins'])

            const aroundAdmin = around(() => expect(entersForAdmins({ session: admin })).resolves.toBe('for admins'))
            await expect(aroundAdmin({ session: visitor })).rejects.toMatchObject(refused)
        })
    })

    test('entered by an internal call makes internal calls', async () => {
        await expect(entersForAdmins.internalCall({})).resolves.toBe('for admins')
    })

    describe('handed a caller', () => {
        const handsCallerOn = defineOperation(contract.handsCallerOn, {
            read: false,
            operation: ({ caller }) => entersForAdmins({ caller }),
        })

        test('enters for the one it stands for', async () => {
            await expect(handsCallerOn({ session: admin })).resolves.toBe('for admins')
            await expect(handsCallerOn({ session: visitor })).rejects.toMatchObject(refused)
            await expect(handsCallerOn.internalCall({})).resolves.toBe('for admins')
        })
    })

    test('entered by a forward enters for the same one', async () => {
        const entersForward = defineForward(contract.entersForward, {
            forward: async ({ enter, mayEnter }) => [await mayEnter(entersForAdmins), await enter(entersForAdmins, {})],
        })
        await expect(entersForward({ session: admin })).resolves.toEqual([true, 'for admins'])
        await expect(entersForward({ session: visitor })).rejects.toMatchObject(refused)
    })

    test('called internally by a read runs no authorizer, whoever entered that', async () => {
        const read = defineSubOperation(internalContract.entersForward, {
            read: true,
            operation: () => entersForAdmins.internalCall({}),
        })
        await expect(read.internalCall({})).resolves.toBe('for admins')
    })

    describe('asking whether it may enter', () => {
        const mayAndDoes = defineForward(contract.enters, {
            forward: ({ enter, mayEnter }) => Promise.all([forAdmins, forCompanyUsers, forAll].map(async part => ({
                may: await mayEnter(part),
                does: await enter(part, {}).then(() => true, () => false),
            }))),
        })
        const answers = (...lets: boolean[]) => lets.map(letIn => ({ may: letIn, does: letIn }))

        test('is told what entering would show, for each kind of asker', async () => {
            await expect(mayAndDoes({ session: visitor })).resolves.toEqual(answers(false, false, true))
            await expect(mayAndDoes({ session: admin })).resolves.toEqual(answers(true, false, true))
            await expect(mayAndDoes({ session: companyUser })).resolves.toEqual(answers(false, true, true))
            await expect(mayAndDoes.internalCall({})).resolves.toEqual(answers(true, true, true))
        })

        test('runs no body', async () => {
            const asks = defineForward(contract.enters, { forward: ({ mayEnter }) => mayEnter(forAdmins) })
            bodiesRun.length = 0
            await expect(asks({ session: admin })).resolves.toBe(true)
            expect(bodiesRun).toEqual([])
        })

        test('has the authorizer data read by the client the forward is called with', async () => {
            const asks = defineForward(contract.enters, { forward: ({ mayEnter }) => mayEnter(whereLicensed) })
            await expect(asks({ session: visitor })).resolves.toBe(false)
            await prisma.$transaction(async tx => {
                await tx.license.create({ data: { name: 'forwardTest', link: 'https://omega.ntnu.no' } })
                await expect(asks({ session: visitor, prisma: tx })).resolves.toBe(true)
            })
        })

        test('of what takes params, or is no operation, is refused rather than answered', async () => {
            const asksOf = (operation: unknown) => defineForward(contract.enters, {
                forward: ({ mayEnter }) => slipped(mayEnter, operation),
            })
            await expect(asksOf(filtered)({ session: admin })).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
            await expect(asksOf(() => 'for all')({ session: admin })).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        })
    })

    describe('refuses to enter, and calls nothing of,', () => {
        const refusedAsNoRead = { errorCode: 'SERVER ERROR' }

        test('what stands in for a read', async () => {
            const called: string[] = []
            const proxied = new Proxy(forAll, {
                apply: () => {
                    called.push('proxied')
                    return Promise.resolve('proxied')
                },
            })
            const assigned = Object.assign(() => {
                called.push('assigned')
                return Promise.resolve('assigned')
            }, forAll)
            for (const standIn of [proxied, assigned]) {
                const enters = defineForward(contract.enters, { forward: ({ enter }) => enter(standIn, {}) })
                await expect(enters({ session: admin })).rejects.toMatchObject(refusedAsNoRead)
                await expect(enters.internalCall({})).rejects.toMatchObject(refusedAsNoRead)
            }
            expect(called).toEqual([])
        })

        test('an operation that says it is no read', async () => {
            const enters = defineForward(contract.enters, { forward: ({ enter }) => slipped(enter, writes, {}) })
            bodiesRun.length = 0
            await expect(enters({ session: admin })).rejects.toMatchObject(refusedAsNoRead)
            await expect(enters.internalCall({})).rejects.toMatchObject(refusedAsNoRead)
            expect(bodiesRun).toEqual([])
        })
    })

    test('cannot enter for another than the one it was entered for', async () => {
        const entersAs = (session: typeof admin) => defineForward(contract.enters, {
            forward: ({ enter }) => slipped(enter, forAdmins, { session }),
        })
        await expect(entersAs(admin)({ session: visitor })).rejects.toMatchObject(refused)
        await expect(entersAs(visitor)({ session: admin })).resolves.toBe('for admins')
    })

    test('is handed nothing of who asks, nor a client', async () => {
        const handed = defineForward(contract.narrowed, { forward: args => Object.keys(args).sort() })
        await expect(handed({ params: { number: 1 }, session: admin })).resolves.toEqual(['enter', 'mayEnter', 'params'])
    })

    test('parses its params before it is judged, with the further checks it gives', async () => {
        const narrowed = defineForward(contract.narrowed, {
            paramsSchema: contract.narrowed.params.refine(({ number }) => number > 0),
            forward: ({ params }) => params.number,
        })
        await expect(narrowed({ params: { number: 1 }, session: admin })).resolves.toBe(1)
        await expect(narrowed({ params: { number: -1 }, session: visitor })).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
        })
        await expect(narrowed.internalCall({ params: { number: -1 } })).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
        })
    })

    test('has an error of its own made a service error', async () => {
        const fails = defineForward(contract.enters, { forward: () => { throw new Error('Not a service error.') } })
        await expect(fails({ session: visitor })).rejects.toMatchObject({ errorCode: 'UNKNOWN ERROR' })
    })
})
