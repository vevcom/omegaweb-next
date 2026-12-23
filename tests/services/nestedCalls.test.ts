import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { describe, expect, test } from '@jest/globals'
import { z } from 'zod'

const admin = Session.fromJsObject({ user: null, memberships: [], permissions: ['LEDGER_ADMIN'] })
const visitor = Session.empty()

const partContract = defineSubContract('nestedCallsTestPart', {
    update: { params: z.object({ partId: z.number() }) },
})

const contract = defineContract('nestedCallsTest', {
    adminsOnly: { authorizer: Require.permission('LEDGER_ADMIN') },
    handsCallerOn: { authorizer: Require.nothing() },
    handsCallerOnTwice: { authorizer: Require.nothing() },
    callsInternally: { authorizer: Require.nothing() },
    readsInternally: { authorizer: Require.nothing() },
    whatAReadIsHanded: { authorizer: Require.nothing() },
    whatAWriteIsHanded: { authorizer: Require.nothing() },
    ownedPart: partContract.update.implement({ authorizer: Require.permission('LEDGER_ADMIN') }),
})

const internalContract = defineSubContract('nestedCallsTestInternal', {
    handsCallerOn: {},
})

const adminsOnly = defineOperation(contract.adminsOnly, {
    read: true,
    operation: () => 'for admins',
})

const handsCallerOn = defineOperation(contract.handsCallerOn, {
    read: false,
    operation: ({ caller }) => adminsOnly({ caller }),
})

const handsCallerOnTwice = defineOperation(contract.handsCallerOnTwice, {
    read: false,
    operation: ({ caller }) => handsCallerOn({ caller }),
})

const callsInternally = defineOperation(contract.callsInternally, {
    read: false,
    operation: () => adminsOnly.internalCall({}),
})

const readsInternally = defineOperation(contract.readsInternally, {
    read: true,
    operation: () => adminsOnly.internalCall({}),
})

const subOperationHandsCallerOn = defineSubOperation(internalContract.handsCallerOn, {
    read: false,
    operation: ({ caller }) => adminsOnly({ caller }),
})

describe('a nested call says who it is made for', () => {
    describe('handed the caller of a session', () => {
        test('the inner authorizer judges that session and lets it in', async () => {
            await expect(handsCallerOn({ session: admin })).resolves.toBe('for admins')
        })

        test('the inner authorizer judges that session and its refusal comes out', async () => {
            await expect(handsCallerOn({ session: visitor })).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        })

        test('the session follows the caller through an operation between', async () => {
            await expect(handsCallerOnTwice({ session: admin })).resolves.toBe('for admins')
            await expect(handsCallerOnTwice({ session: visitor })).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        })

        test('the caller decides, also when it is handed on from under an internal call', async () => {
            const entered = defineOperation(contract.handsCallerOn, {
                read: false,
                operation: ({ caller }) => defineSubOperation(internalContract.handsCallerOn, {
                    read: false,
                    operation: () => adminsOnly({ caller }),
                }).internalCall({}),
            })
            await expect(entered({ session: admin })).resolves.toBe('for admins')
            await expect(entered({ session: visitor })).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        })
    })

    describe('handed the caller of an internal call', () => {
        test('no inner authorizer runs', async () => {
            await expect(handsCallerOn.internalCall({})).resolves.toBe('for admins')
            await expect(handsCallerOnTwice.internalCall({})).resolves.toBe('for admins')
        })

        test('nor under the internal call of a sub-operation', async () => {
            await expect(subOperationHandsCallerOn.internalCall({})).resolves.toBe('for admins')
        })

        test('nor under bypassAuth, while it exists', async () => {
            await expect(handsCallerOn({ session: visitor, bypassAuth: true })).resolves.toBe('for admins')
        })

        test('nor when the internal call was made by an operation entered with a session', async () => {
            const entered = defineOperation(contract.handsCallerOn, {
                read: false,
                operation: () => handsCallerOn.internalCall({}),
            })
            await expect(entered({ session: visitor })).resolves.toBe('for admins')
        })
    })

    describe('an internal call', () => {
        test('runs no authorizer, from a read and from what is no read', async () => {
            await expect(adminsOnly({ session: visitor })).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
            await expect(readsInternally({ session: visitor })).resolves.toBe('for admins')
            await expect(callsInternally({ session: visitor })).resolves.toBe('for admins')
        })

        test('of an owner\'s implementation still runs its ownership check and beforeRun', async () => {
            const ran: string[] = []
            const update = defineSubOperation(partContract.update, {
                read: false,
                operation: ({ params }) => params.partId,
            })
            const ownedPart = update.implement(contract.ownedPart, {
                ownershipCheck: ({ params }) => params.partId === 1,
                beforeRun: () => { ran.push('beforeRun') },
            })

            await expect(ownedPart({ params: { partId: 1 }, session: visitor })).rejects.toMatchObject({
                errorCode: 'UNAUTHENTICATED',
            })
            await expect(ownedPart.internalCall({ params: { partId: 1 } })).resolves.toBe(1)
            expect(ran).toEqual(['beforeRun'])
            await expect(ownedPart.internalCall({ params: { partId: 2 } })).rejects.toMatchObject({
                errorCode: 'DISSALLOWED',
            })
            await expect(update.internalCall({ params: { partId: 2 } })).resolves.toBe(2)
        })
    })

    describe('what a body is handed of who asks', () => {
        const ofWhoAsks = (handed: object) => ['caller', 'session', 'bypassAuth'].filter(key => key in handed)

        const whatAReadIsHanded = defineOperation(contract.whatAReadIsHanded, {
            read: true,
            operation: ofWhoAsks,
        })
        const whatAWriteIsHanded = defineOperation(contract.whatAWriteIsHanded, {
            read: false,
            operation: ({ caller, ...handed }) => ({
                beside: ofWhoAsks(handed),
                callerKeys: Object.keys(caller),
                callerAsJson: JSON.stringify(caller),
            }),
        })

        test('a read is handed nothing of it', async () => {
            await expect(whatAReadIsHanded({ session: admin })).resolves.toEqual([])
            await expect(whatAReadIsHanded.internalCall({})).resolves.toEqual([])
        })

        test('what is no read is handed a caller that holds nothing, and nothing beside it', async () => {
            await expect(whatAWriteIsHanded({ session: admin })).resolves.toEqual({
                beside: [],
                callerKeys: [],
                callerAsJson: '{}',
            })
        })
    })
})
