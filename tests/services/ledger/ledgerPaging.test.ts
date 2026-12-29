import { prisma } from '@/prisma-pn-client-instance'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import { expectToGoOn, moments } from 'tests/goesOn'
import { describe, test } from '@jest/globals'

describe('the next page goes on after the last row, also among rows of the same moment and once that row is deleted', () => {
    test('of the accounts', async () => {
        await expectToGoOn({
            created: await prisma.ledgerAccount.createManyAndReturn({
                data: moments.map(createdAt => ({ type: 'GROUP', name: 'paged', createdAt })),
            }),
            details: { accountType: 'GROUP' },
            read: ledgerAccountOperations.readPage.internalCall,
            cursorOf: ({ id, createdAt }) => ({ id, createdAt }),
            remove: id => prisma.ledgerAccount.delete({ where: { id } }),
        })
    })

    test('of the transactions of an account', async () => {
        const { id: accountId } = await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: 'paged' } })
        const created = await prisma.ledgerTransaction.createManyAndReturn({
            data: moments.map(createdAt => ({ purpose: 'DEPOSIT', state: 'SUCCEEDED', createdAt })),
        })
        await prisma.ledgerEntry.createMany({
            data: created.map(({ id }) => ({ ledgerTransactionId: id, ledgerAccountId: accountId, funds: 100 })),
        })
        await expectToGoOn({
            created,
            details: { accountId },
            read: ledgerTransactionOperations.readPage.internalCall,
            cursorOf: ({ id, createdAt }) => ({ id, createdAt }),
            remove: id => prisma.$transaction([
                prisma.ledgerEntry.deleteMany({ where: { ledgerTransactionId: id } }),
                prisma.ledgerTransaction.delete({ where: { id } }),
            ]),
        })
    })
})
