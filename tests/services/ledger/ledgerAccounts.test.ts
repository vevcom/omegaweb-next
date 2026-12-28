import { testSession } from 'tests/utils'
import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { userOperations } from '@/services/users/operations'
import { describe, expect, test } from '@jest/globals'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { MembershipFiltered } from '@/services/groups/types'
import type { Permission } from '@/prisma-generated-pn-types'

type SessionUser = NonNullable<Parameters<typeof Session.fromJsObject>[0]['user']>

const sessionOf = (
    userId: number,
    permissions: Permission[],
    memberships: MembershipFiltered[] = [],
): SessionMaybeUser => Session.fromJsObject({
    memberships,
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

    test('adds and removes the groups named and no others, and an account that does not exist is not found', async () => {
        const session = sessionOf(1, ['LEDGER_USE', 'LEDGER_ADMIN'])
        const [kept, removed, added] = [
            await createManualGroup('kept-group'),
            await createManualGroup('removed-group'),
            await createManualGroup('added-group'),
        ]
        const { id } = await ledgerAccountOperations.create({ data: { name: 'Felles', groupIds: [kept, removed] }, session })

        const params = { ledgerAccountId: id }
        await ledgerAccountOperations.updateAsAdmin({
            params,
            data: { addGroupIds: [kept, added], removeGroupIds: [removed] },
            session,
        })
        expect(await ledgerAccountOperations.read({ params, session })).toMatchObject({
            name: 'Felles',
            groupIds: expect.arrayContaining([kept, added]),
            ownership: { userId: null, groupIds: { length: 2 } },
        })

        await expect(ledgerAccountOperations.updateAsAdmin({
            params: { ledgerAccountId: -1 },
            data: { frozen: false },
            session,
        })).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
    })
})

describe('reading the accounts a session has access to', () => {
    test('gives the own account and those of the groups it is active in, and all of them to an admin', async () => {
        const [owner, other] = [await createUserWithAccount('accessowner'), await createUserWithAccount('accessother')]
        const [activeGroup, formerGroup] = [
            await createManualGroup('access-active-group'),
            await createManualGroup('access-former-group'),
        ]
        const [active, former] = [
            await ledgerAccountOperations.create.internalCall({ data: { name: 'Aktiv', groupIds: [activeGroup] } }),
            await ledgerAccountOperations.create.internalCall({ data: { name: 'Tidligere', groupIds: [formerGroup] } }),
        ]
        const memberships = [
            { groupId: activeGroup, order: 105, active: true, admin: false },
            { groupId: formerGroup, order: 104, active: false, admin: false },
        ]
        const session = sessionOf(owner.userId, [], memberships)
        const accessible = async (reader: SessionMaybeUser, includeUserAccounts = true) => (
            await ledgerAccountOperations.readAccessible({
                params: { includeGroupAccounts: true, includeUserAccounts },
                session: reader,
            })
        ).map(({ id }) => id)

        expect(await accessible(session)).toEqual([owner.accountId, active.id])
        expect(await accessible(session, false)).toEqual([active.id])
        expect(await accessible(sessionOf(owner.userId, ['LEDGER_ADMIN'], memberships)))
            .toEqual(expect.arrayContaining([owner.accountId, other.accountId, active.id, former.id]))
        await expect(accessible(testSession({}))).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })
})
