import logger from '@/lib/logger'
import { afterAll, expect, jest, test } from '@jest/globals'

const failures = {
    cancelStaleLedgerTransactions: new Error('No canceling'),
    reimburseUnclaimedPayments: new Error('No reimbursing'),
    flagUnbalancedLedgerTransactions: new Error('No flagging'),
}

afterAll(() => {
    jest.restoreAllMocks()
})

test('a check of the ledger sweeper that fails is logged with its error, and the next still runs', async () => {
    jest.doMock('../../src/services/ledger/sweeper', () => Object.fromEntries(
        Object.entries(failures).map(([name, error]) => [name, () => Promise.reject(error)])
    ))
    jest.spyOn(logger, 'warn').mockImplementation(() => logger)
    const logged = jest.spyOn(logger, 'error').mockImplementation(() => logger)
    const { workers } = await import('@/workers/definitions')

    await workers.ledger.tick()

    expect(logged.mock.calls).toEqual([
        ['Ledger sweeper failed to cancel stale transactions', { error: failures.cancelStaleLedgerTransactions }],
        ['Ledger sweeper failed to reimburse unclaimed payments', { error: failures.reimburseUnclaimedPayments }],
        ['Ledger sweeper failed to flag unbalanced transactions', { error: failures.flagUnbalancedLedgerTransactions }],
    ])
})
