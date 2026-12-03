import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { userOperations } from '@/services/users/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { testSession } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

function sessionOf(user: UserFiltered | null, permissions: Permission[] = []) {
    return testSession({ memberships: [], permissions, user })
}

async function createUserWithCard(username: string) {
    return prisma.user.create({
        data: {
            username,
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            studentCard: `card-${username}`,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
}

const studentCardOf = async (userId: number) =>
    (await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { studentCard: true } })).studentCard

describe('connecting a student card', () => {
    test('the owner can connect a card to themselves', async () => {
        const owner = await createUserWithCard('connectowner')

        await userOperations.connectStudentCard({
            params: { id: owner.id },
            data: { studentCard: 'new-card' },
            session: sessionOf(owner),
        })

        expect(await studentCardOf(owner.id)).toBe('new-card')
    })

    test('another user cannot connect a card to the user', async () => {
        const owner = await createUserWithCard('connectkept')
        const other = await createUserWithCard('connectother')

        await expect(userOperations.connectStudentCard({
            params: { id: owner.id },
            data: { studentCard: 'others-card' },
            session: sessionOf(other),
        })).rejects.toThrow(Smorekopp)

        expect(await studentCardOf(owner.id)).toBe('card-connectkept')
    })

    test('not even a user admin can connect a card to someone else', async () => {
        const owner = await createUserWithCard('connectnoadmin')
        const admin = await createUserWithCard('connectadmin')

        await expect(userOperations.connectStudentCard({
            params: { id: owner.id },
            data: { studentCard: 'admins-card' },
            session: sessionOf(admin, ['USERS_ADMIN']),
        })).rejects.toThrow(Smorekopp)

        expect(await studentCardOf(owner.id)).toBe('card-connectnoadmin')
    })
})

describe('disconnecting a student card', () => {
    test('the owner can disconnect their own card', async () => {
        const owner = await createUserWithCard('cardowner')

        await userOperations.disconnectStudentCard({ params: { id: owner.id }, session: sessionOf(owner) })

        expect(await studentCardOf(owner.id)).toBeNull()
    })

    test('a user admin can disconnect someone else\'s card', async () => {
        const owner = await createUserWithCard('cardlost')
        const admin = await createUserWithCard('cardadmin')

        await userOperations.disconnectStudentCard({
            params: { id: owner.id },
            session: sessionOf(admin, ['USERS_ADMIN']),
        })

        expect(await studentCardOf(owner.id)).toBeNull()
    })

    test('another user cannot disconnect the card', async () => {
        const owner = await createUserWithCard('cardkept')
        const other = await createUserWithCard('cardother')

        await expect(userOperations.disconnectStudentCard({ params: { id: owner.id }, session: sessionOf(other) }))
            .rejects.toThrow(Smorekopp)

        expect(await studentCardOf(owner.id)).toBe('card-cardkept')
    })
})
