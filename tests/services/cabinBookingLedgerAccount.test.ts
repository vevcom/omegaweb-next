import { testSession, writtenAs } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

let user: UserFiltered
let currentOrder: number
let groupId: number
let previousAccountId: number
let groupAccountId: number

describe('linking the cabin to the account its bookings are paid into', () => {
    beforeAll(async () => {
        user = await prisma.user.create({
            data: {
                username: 'cabin-ledger-test',
                email: 'cabin-ledger-test@omega.ntnu.no',
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
            },
            select: userPrivateSelection,
        })
        currentOrder = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
        groupId = (await prisma.group.create({
            data: {
                groupType: 'MANUAL_GROUP',
                order: currentOrder,
                manualGroup: { create: { name: 'Hyttestyret', shortName: 'cabin-ledger-test' } },
            },
        })).id
        previousAccountId = (await prisma.ledgerAccount.create({
            data: { type: 'GROUP', name: 'Gammel hyttekonto', special: 'CABIN' },
        })).id
        groupAccountId = (await prisma.ledgerAccount.create({
            data: { type: 'GROUP', name: 'Hyttestyrets konto', groups: { create: { groupId } } },
        })).id
    })

    test('a cabin admin with no access to the account is refused', async () => {
        await expect(connect(groupAccountId, ['CABIN_ADMIN'])).rejects.toMatchObject({
            errorCode: 'UNAUTHORIZED',
            errors: [{
                message: writtenAs('Du trenger tillatelse \'LEDGER_ADMIN\' for å få tilgang eller ' +
                    'Du har ikke tilgang til denne ressursen'),
            }],
        })
        expect(await cabinAccountId()).toBe(previousAccountId)
    })

    test('a ledger admin who is no cabin admin is refused', async () => {
        await expect(connect(groupAccountId, ['LEDGER_ADMIN'], true)).rejects.toMatchObject({
            errorCode: 'UNAUTHORIZED',
            errors: [{
                message: writtenAs(expect.stringContaining('Du trenger tillatelse \'CABIN_ADMIN\' for å få tilgang')),
            }],
        })
        expect(await cabinAccountId()).toBe(previousAccountId)
    })

    test('only a group account can be linked', async () => {
        const userAccountId = (await prisma.ledgerAccount.findFirstOrThrow({ where: { user: { id: user.id } } })).id

        await expect(connect(userAccountId, ['CABIN_ADMIN', 'LEDGER_ADMIN'])).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: 'Hytta kan bare knyttes til en gruppekonto.' }],
        })
        expect(await cabinAccountId()).toBe(previousAccountId)
    })

    test('a cabin admin in the account\'s group moves the mark to it', async () => {
        await expect(connect(groupAccountId, ['CABIN_ADMIN'], true)).resolves.toEqual({
            id: groupAccountId,
            name: 'Hyttestyrets konto',
        })
        expect(await cabinAccountId()).toBe(groupAccountId)
        expect(await prisma.ledgerAccount.count({ where: { special: 'CABIN' } })).toBe(1)
    })
})

function connect(ledgerAccountId: number, permissions: Permission[], memberOfGroup = false) {
    return cabinBookingOperations.connectToLedgerAccount({
        data: { ledgerAccountId },
        session: testSession({
            user,
            permissions,
            memberships: memberOfGroup ? [{ groupId, order: currentOrder, active: true, admin: false }] : [],
        }),
    })
}

async function cabinAccountId() {
    return (await prisma.ledgerAccount.findUniqueOrThrow({ where: { special: 'CABIN' } })).id
}
