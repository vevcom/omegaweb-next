import { allSettledOrThrow, writtenAs } from 'tests/utils'
import { prisma } from '@/prisma/client'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { userOperations } from '@/services/users/operations'
import { paymentOperations } from '@/services/ledger/payments/operations'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import { ledgerMovementOperations } from '@/services/ledger/movements/operations'
import { beforeAll, beforeEach, afterEach, describe, expect, test } from '@jest/globals'

const TEST_ACCOUNT_COUNT = 3
const INITIAL_BALANCE = { amount: 100_00, fees: 10_00 }

describe('ledger transactions', () => {
    const testAccountIds: number[] = []

    // Set up ledger accounts
    beforeAll(async () => {
        // TODO: Create utility to create test accounts
        await allSettledOrThrow(Array.from({ length: TEST_ACCOUNT_COUNT }).map(async (_, i) => {
            const username = `testuser${i + 1}`

            const testUser = await userOperations.create.internalCall({
                data: {
                    email: `${username}@example.com`,
                    firstname: 'Test',
                    lastname: 'User',
                    username,
                },
            })

            // userOperations.create already gave the user a ledger account - just read it.
            const testAccount = await ledgerAccountOperations.read.internalCall({
                params: { userId: testUser.id },
            })

            testAccountIds.push(testAccount.id)
        }))
    })

    afterEach(async () => {
        await prisma.ledgerEntry.deleteMany({})
        await prisma.ledgerTransaction.deleteMany({})
    })

    beforeEach(async () => {
        await allSettledOrThrow(testAccountIds.map(async accountId => {
            const manualPayment = await paymentOperations.createManual.internalCall({
                params: {
                    funds: INITIAL_BALANCE.amount,
                    manualFees: INITIAL_BALANCE.fees,
                },
            })

            await ledgerTransactionOperations.create.internalCall({
                params: {
                    purpose: 'DEPOSIT',
                    ledgerEntries: [{
                        ledgerAccountId: accountId,
                        funds: INITIAL_BALANCE.amount,
                    }],
                    paymentId: manualPayment.id,
                },
            })
        })
        )
    })

    describe('external transactions', () => {
        test('a payout of fees alone can not pay out more fees than the account holds', async () => {
            const accountId = testAccountIds[0]
            const payOutFees = (fees: number) => ledgerMovementOperations.createPayout.internalCall({
                params: { ledgerAccountId: accountId },
                data: { funds: 0, fees },
            })

            await expect(payOutFees(INITIAL_BALANCE.fees)).resolves.toMatchObject({ state: 'SUCCEEDED' })
            // Refused only if the balance counts the first payout, an entry with fees but no funds.
            await expect(payOutFees(1_00)).rejects.toMatchObject({
                errorCode: 'INSUFFICIENT FUNDS',
                errors: [{ message: writtenAs(expect.stringContaining('Ikke nok midler')) }],
            })

            expect(await ledgerAccountOperations.calculateBalance.internalCall({
                params: { ledgerAccountId: accountId },
            })).toEqual({ amount: INITIAL_BALANCE.amount, fees: 0 })
        })
    })

    describe('internal transactions', () => {
        const validLedgerEntries: number[][] = [
            // No entries
            [],
            // Transfer between two accounts
            [100_00, -100_00],
            // Transfer between three accounts - two debits and one credit
            [100_00, -50_00, -50_00],
            // Transfer between three accounts - two credits and one debit
            [-100_00, 50_00, 50_00],
        ]

        test.each(validLedgerEntries)('valid internal transactions', async (...entries) => {
            const transaction = await ledgerTransactionOperations.create.internalCall({
                params: {
                    ledgerEntries: entries.map((funds, i) => ({ funds, ledgerAccountId: testAccountIds[i] })),
                    purpose: 'DEPOSIT',
                },
            })

            expect(transaction).toMatchObject({
                state: 'SUCCEEDED',
            })

            const balances = await ledgerAccountOperations.calculateBalances.internalCall({
                params: { ledgerAccountIds: testAccountIds },
            })

            entries.forEach((amount, i) => {
                const accountId = testAccountIds[i]
                const balance = balances[accountId]

                expect(balance.amount).toBe(INITIAL_BALANCE.amount + amount)
            })
        })

        test('only one of two simultaneous debits for the full balance succeeds', async () => {
            const [accountId, otherAccountId] = testAccountIds
            const debit = () => transfer(accountId, otherAccountId, INITIAL_BALANCE.amount)

            const results = await meetingAtTheLock([accountId], [debit, debit])

            expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1)
            expect(results).toContainEqual({
                status: 'rejected',
                reason: expect.objectContaining({ errorCode: 'INSUFFICIENT FUNDS' }),
            })
            expect(await amountsOf([accountId])).toEqual([0])
        })

        test('why a transaction failed is stored in bokmål, and told in every language', async () => {
            const [accountId, otherAccountId] = testAccountIds
            const reason = 'En eller flere kontoer er frossene.'
            const freeze = (frozen: boolean) => prisma.ledgerAccount.update({ where: { id: accountId }, data: { frozen } })

            await freeze(true)
            // Not in a transaction of its own, which would take the failed one back.
            await expect(ledgerTransactionOperations.create.internalCall({
                params: {
                    purpose: 'EVENT_PAYMENT',
                    ledgerEntries: [
                        { ledgerAccountId: otherAccountId, funds: 1_00 },
                        { ledgerAccountId: accountId, funds: -1_00 },
                    ],
                },
            }))
                .rejects.toMatchObject({ errorCode: 'ACCOUNT FROZEN', errors: [{ message: writtenAs(reason) }] })
            await freeze(false)

            const failed = await prisma.ledgerTransaction.findFirst({ where: { state: 'FAILED' } })
            expect(failed).toMatchObject({ reason })
        })

        test('two simultaneous debits both succeed when the balance covers them', async () => {
            const [accountId, firstPayerId, secondPayerId] = testAccountIds

            const results = await meetingAtTheLock([accountId], [
                () => transfer(accountId, firstPayerId, 50_00),
                () => transfer(accountId, secondPayerId, 50_00),
            ])

            expect(results).toMatchObject([{ status: 'fulfilled' }, { status: 'fulfilled' }])
            expect(await amountsOf(testAccountIds)).toEqual([0, 150_00, 150_00])
        })

        test('a refund to a user and a payment by them, into the account refunded from, both succeed', async () => {
            const [groupAccountId, payerId] = testAccountIds

            const results = await meetingAtTheLock([groupAccountId, payerId], [
                () => transfer(groupAccountId, payerId, 50_00),
                () => transfer(payerId, groupAccountId, 30_00),
            ])

            expect(results).toMatchObject([{ status: 'fulfilled' }, { status: 'fulfilled' }])
            expect(await amountsOf([groupAccountId, payerId])).toEqual([80_00, 120_00])
        })

        const invalidLedgerEntries: number[][] = [
            // Only one entry
            [100],
            [-100],
            // Non-zero sum
            [100_00, -99_00],
            [-1919, 1000_00],
            [100_00, -50_00, -50_01],
        ]

        test.each(invalidLedgerEntries)('invalid internal transactions', async (...entries) => {
            const transactionPromise = ledgerTransactionOperations.create.internalCall({
                params: {
                    ledgerEntries: entries.map((funds, i) => ({ funds, ledgerAccountId: testAccountIds[i] })),
                    purpose: 'DEPOSIT',
                },
            })

            await expect(transactionPromise).rejects.toThrow()

            const balances = await ledgerAccountOperations.calculateBalances.internalCall({
                params: { ledgerAccountIds: testAccountIds },
            })

            testAccountIds.forEach(accountId => {
                const balance = balances[accountId]

                expect(balance.amount).toBe(INITIAL_BALANCE.amount)
            })
        })
    })
})

/** In a transaction of its own, as every caller does it, since the lock advance() takes is held until that ends. */
function transfer(fromAccountId: number, toAccountId: number, funds: number) {
    return prisma.$transaction(tx => ledgerTransactionOperations.create.internalCall({
        params: {
            purpose: 'EVENT_PAYMENT',
            ledgerEntries: [
                { ledgerAccountId: toAccountId, funds },
                { ledgerAccountId: fromAccountId, funds: -funds },
            ],
        },
        prisma: tx,
    }))
}

/**
 * Starts the transfers and holds the accounts until every one of them has inserted its entries and waits for the
 * lock advance() takes. The strength of the hold lets the entries in and the lock not.
 */
async function meetingAtTheLock(ledgerAccountIds: number[], transfers: (() => Promise<unknown>)[]) {
    let results: Promise<PromiseSettledResult<unknown>[]> = Promise.resolve([])
    await prisma.$transaction(async tx => {
        await tx.$queryRaw`
            SELECT id FROM "LedgerAccount" WHERE id = ANY(${ledgerAccountIds}) ORDER BY id FOR NO KEY UPDATE
        `
        results = Promise.allSettled(transfers.map(start => start()))
        await untilWaitingForLocks(transfers.length)
    })
    return results
}

async function untilWaitingForLocks(count: number) {
    const deadline = Date.now() + 4000
    while (await countWaitingForLocks() < count) {
        if (Date.now() > deadline) throw new Error('The transfers never came to wait for the lock')
        await new Promise(resolve => setTimeout(resolve, 10))
    }
}

async function countWaitingForLocks() {
    const waiting = await prisma.$queryRaw<{ pid: number }[]>`
        SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'
    `
    return waiting.length
}

async function amountsOf(ledgerAccountIds: number[]) {
    const balances = await ledgerAccountOperations.calculateBalances.internalCall({ params: { ledgerAccountIds } })
    return ledgerAccountIds.map(id => balances[id].amount)
}
