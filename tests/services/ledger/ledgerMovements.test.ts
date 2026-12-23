import { Smorekopp } from '@/services/error'
import { stripe } from '@/lib/stripe'
import { prisma } from '@/prisma-pn-client-instance'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
// eslint-disable-next-line no-restricted-imports -- A test of the authorizer itself, which nothing else hands out.
import { ledgerMovementContract } from '@/services/ledger/movements/contract'
import { ledgerMovementOperations } from '@/services/ledger/movements/operations'
import { STRIPE_MINIMUM_PAYMENT_AMOUNT } from '@/services/ledger/payments/constants'
import { userOperations } from '@/services/users/operations'
import { testSession } from 'tests/utils'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { Session } from '@/auth/session/Session'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

const DEPOSIT = 100_00

type SessionUser = NonNullable<Parameters<typeof Session.fromJsObject>[0]['user']>

const sessionOf = (userId: number | null, permissions: Permission[], groupIds: number[] = []) => testSession({
    memberships: groupIds.map(groupId => ({ groupId, admin: false, active: true, order: 0 })),
    permissions,
    user: userId === null ? null : { id: userId } as SessionUser,
})

const depositAuthorizer = ledgerMovementContract.createDeposit.authorizer

describe('ledgerMovementContract.createDeposit', () => {
    const OWNER_ID = 1
    const GROUP_ID = 7
    const ownedAccount = { userId: OWNER_ID, groupIds: [] }
    const foreignAccount = { userId: OWNER_ID + 1, groupIds: [] }
    const groupAccount = { userId: null, groupIds: [GROUP_ID] }

    test('an owner may deposit to their own account', () => {
        const authorizer = depositAuthorizer.data({ accounts: [ownedAccount], callerId: OWNER_ID })
        expect(authorizer.auth(sessionOf(OWNER_ID, ['LEDGER_USE'])).authorized).toBe(true)
        expect(authorizer.auth(sessionOf(OWNER_ID, [])).authorized).toBe(false)
    })

    test('a member may deposit to the account of their group', () => {
        const authorizer = depositAuthorizer.data({ accounts: [groupAccount], callerId: OWNER_ID })
        expect(authorizer.auth(sessionOf(OWNER_ID, ['LEDGER_USE'], [GROUP_ID])).authorized).toBe(true)
        expect(authorizer.auth(sessionOf(OWNER_ID, ['LEDGER_USE'])).authorized).toBe(false)
    })

    test('the account of someone else takes LEDGER_ADMIN', () => {
        const authorizer = depositAuthorizer.data({ accounts: [foreignAccount], callerId: OWNER_ID })
        expect(authorizer.auth(sessionOf(OWNER_ID, ['LEDGER_USE'])).authorized).toBe(false)
        expect(authorizer.auth(sessionOf(OWNER_ID, ['LEDGER_USE', 'LEDGER_ADMIN'])).authorized).toBe(true)
    })

    test('the one paying is the session\'s user', () => {
        const authorizer = depositAuthorizer.data({ accounts: [ownedAccount], callerId: OWNER_ID + 1 })
        expect(authorizer.auth(sessionOf(OWNER_ID, ['LEDGER_USE', 'LEDGER_ADMIN'])).authorized).toBe(false)
    })

    test('a visitor who is not logged in may not deposit, whatever their permissions', () => {
        const authorizer = depositAuthorizer.data({ accounts: [foreignAccount], callerId: undefined })
        expect(authorizer.auth(sessionOf(null, ['LEDGER_USE'])).authorized).toBe(false)
        expect(authorizer.auth(sessionOf(null, ['LEDGER_USE', 'LEDGER_ADMIN'])).authorized).toBe(false)
    })
})

describe('creating deposits', () => {
    let createdIntents = 0
    let createIntent: ReturnType<typeof jest.spyOn>

    beforeEach(() => {
        createIntent = jest.spyOn(stripe.paymentIntents, 'create').mockImplementation(() => {
            createdIntents++
            const id = `pi_test_deposit_${createdIntents}`
            return Promise.resolve({ id, client_secret: `${id}_secret` } as never)
        })
        jest.spyOn(stripe.customers, 'create').mockImplementation(() => Promise.resolve(
            { id: `cus_test_deposit_${createdIntents}` } as never
        ))
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    async function createUserWithAccount(username: string) {
        const user = await userOperations.create({
            data: {
                email: `${username}@omega.ntnu.no`,
                firstname: 'Test',
                lastname: 'Testesen',
                username,
                emailVerified: new Date().toISOString(),
            },
            bypassAuth: true,
        })
        const account = await ledgerAccountOperations.read({ params: { userId: user.id }, bypassAuth: true })
        return { userId: user.id, accountId: account.id }
    }

    const deposit = (ledgerAccountId: number, session: SessionMaybeUser, funds = DEPOSIT, description?: string) =>
        ledgerMovementOperations.createDeposit({
            params: { ledgerAccountId, paidById: session.user?.id },
            data: { provider: 'STRIPE', funds, description },
            session,
        })

    test('a user may deposit to their own account, and it is sent to Stripe', async () => {
        const owner = await createUserWithAccount('depositowner')

        const transaction = await deposit(owner.accountId, sessionOf(owner.userId, ['LEDGER_USE']))

        expect(transaction.payment).toMatchObject({ state: 'PROCESSING', funds: DEPOSIT })
        expect(createIntent).toHaveBeenCalledTimes(1)
    })

    test('a user may not deposit to the account of someone else', async () => {
        const owner = await createUserWithAccount('depositvictim')
        const other = await createUserWithAccount('depositstranger')
        const paymentsBefore = await prisma.payment.count()

        await expect(deposit(owner.accountId, sessionOf(other.userId, ['LEDGER_USE'])))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        expect(await prisma.payment.count()).toBe(paymentsBefore)
        expect(createIntent).not.toHaveBeenCalled()
    })

    test('a visitor who is not logged in may not deposit', async () => {
        const owner = await createUserWithAccount('depositvisited')

        await expect(deposit(owner.accountId, sessionOf(null, ['LEDGER_USE'])))
            .rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(createIntent).not.toHaveBeenCalled()
    })

    test('a STRIPE deposit below the minimum is refused, but a MANUAL one is not', async () => {
        const owner = await createUserWithAccount('depositsmall')

        await expect(deposit(owner.accountId, sessionOf(owner.userId, ['LEDGER_USE']), STRIPE_MINIMUM_PAYMENT_AMOUNT - 1))
            .rejects.toThrow(new Smorekopp('BAD DATA'))
        expect(createIntent).not.toHaveBeenCalled()

        // The minimum is Stripe's own processing floor, not a general rule - a MANUAL deposit
        // (e.g. an admin recording cash received) has no such floor.
        const byHand = await ledgerMovementOperations.createDeposit({
            params: { ledgerAccountId: owner.accountId },
            data: { provider: 'MANUAL', funds: STRIPE_MINIMUM_PAYMENT_AMOUNT - 1 },
            bypassAuth: true,
        })
        expect(byHand.state).toBe('SUCCEEDED')
    })

    test('LEDGER_ADMIN may deposit to any account, and only a MANUAL deposit keeps its description', async () => {
        const owner = await createUserWithAccount('depositdescribed')
        const admin = await createUserWithAccount('depositadmin')
        const adminSession = sessionOf(admin.userId, ['LEDGER_USE', 'LEDGER_ADMIN'])

        const byStripe = await deposit(owner.accountId, adminSession, DEPOSIT, 'Via Stripe')
        const byHand = await ledgerMovementOperations.createDeposit({
            params: { ledgerAccountId: owner.accountId, paidById: admin.userId },
            data: {
                provider: 'MANUAL',
                funds: DEPOSIT,
                description: 'Kontant',
            },
            session: adminSession,
        })

        expect(byStripe.description).toBeNull()
        expect(byHand.description).toBe('Kontant')
    })

    test('an owner may not deposit by hand without LEDGER_ADMIN', async () => {
        const owner = await createUserWithAccount('depositbyhand')

        await expect(ledgerMovementOperations.createDeposit({
            params: { ledgerAccountId: owner.accountId, paidById: owner.userId },
            data: { provider: 'MANUAL', funds: DEPOSIT },
            session: sessionOf(owner.userId, ['LEDGER_USE']),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        expect(await balanceOf(owner.accountId)).toBe(0)
    })

    test('an owner may not pay out of their account without LEDGER_ADMIN', async () => {
        const owner = await createUserWithAccount('payoutowner')
        await ledgerMovementOperations.createDeposit({
            params: { ledgerAccountId: owner.accountId },
            data: { provider: 'MANUAL', funds: DEPOSIT },
            bypassAuth: true,
        })

        await expect(ledgerMovementOperations.createPayout({
            params: { ledgerAccountId: owner.accountId },
            data: { funds: DEPOSIT, fees: 0 },
            session: sessionOf(owner.userId, ['LEDGER_USE']),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        expect(await balanceOf(owner.accountId)).toBe(DEPOSIT)
    })
})

async function balanceOf(ledgerAccountId: number) {
    const balance = await ledgerAccountOperations.calculateBalance({ params: { ledgerAccountId }, bypassAuth: true })
    return balance.amount
}
