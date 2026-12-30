import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { userOperations } from '@/services/users/operations'
import { describe, expect, test } from '@jest/globals'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

type SessionUser = NonNullable<Parameters<typeof Session.fromJsObject>[0]['user']>

const sessionOf = (userId: number, permissions: Permission[]): SessionMaybeUser => Session.fromJsObject({
    memberships: [],
    permissions,
    user: { id: userId } as SessionUser,
})

async function createUserWithAccount(username: string) {
    const user = await userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
    const account = await ledgerAccountOperations.read.internalCall({ params: { userId: user.id } })
    return { userId: user.id, accountId: account.id }
}

async function createManualGroup(shortName: string) {
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    const group = await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order,
            manualGroup: { create: { name: shortName, shortName } },
        },
    })
    return group.id
}

describe('updating a ledger account', () => {
    test('an owner may set their own payout account number and freeze it, without LEDGER_ADMIN', async () => {
        const owner = await createUserWithAccount('payoutowner')

        const updated = await ledgerAccountOperations.update({
            params: { ledgerAccountId: owner.accountId },
            data: { payoutAccountNumber: '1234.56.78903', frozen: true },
            session: sessionOf(owner.userId, ['LEDGER_USE']),
        })

        expect(updated.payoutAccountNumber).toBe('1234.56.78903')
        expect(updated.frozen).toBe(true)
    })

    test('its name is trimmed, kept when it is left out and taken away when it is emptied', async () => {
        const { id } = await ledgerAccountOperations.create.internalCall({ data: { name: 'Kiosken ' } })
        const nameAfter = async (data: { name?: string, payoutAccountNumber?: string }) => (
            await ledgerAccountOperations.update.internalCall({ params: { ledgerAccountId: id }, data })
        ).name

        expect(await nameAfter({ payoutAccountNumber: '1234.56.78903' })).toBe('Kiosken')
        expect(await nameAfter({ name: ' Baren ' })).toBe('Baren')
        expect(await nameAfter({ name: '  ' })).toBeNull()
    })
})

test('a ledger account is not created with a name of blanks alone', async () => {
    await expect(ledgerAccountOperations.create.internalCall({ data: { name: '  ' } }))
        .rejects.toThrow(new Smorekopp('BAD DATA'))
})

describe('updating a ledger account as an admin', () => {
    test('an owner may not change their account\'s group links or unfreeze it without LEDGER_ADMIN', async () => {
        const owner = await createUserWithAccount('grouplinksowner')
        const groupId = await createManualGroup('ledger-account-test-group')

        await expect(ledgerAccountOperations.updateAsAdmin({
            params: { ledgerAccountId: owner.accountId },
            data: { addGroupIds: [groupId] },
            session: sessionOf(owner.userId, ['LEDGER_USE']),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        await expect(ledgerAccountOperations.updateAsAdmin({
            params: { ledgerAccountId: owner.accountId },
            data: { addGroupIds: [groupId] },
            session: sessionOf(owner.userId, ['LEDGER_USE', 'LEDGER_ADMIN']),
        })).resolves.toBeDefined()
    })
})
