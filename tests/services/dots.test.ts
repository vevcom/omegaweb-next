import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { dotOperations } from '@/services/dots/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { testSession } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

describe('dots', () => {
    test('are given by a dots admin in their own name alone', async () => {
        const [admin, other, user] = await Promise.all(['dotadmin', 'dotother', 'dotuser'].map(createUser))
        const data = { value: 2, reason: 'Kom for sent', userId: user.id }

        await expect(dotOperations.create({
            params: { accuserId: admin.id },
            data,
            session: sessionOf(admin),
        })).rejects.toThrow(Smorekopp)
        await expect(dotOperations.create({
            params: { accuserId: other.id },
            data,
            session: sessionOf(admin, ['DOTS_ADMIN']),
        })).rejects.toThrow(Smorekopp)

        const dot = await dotOperations.create({
            params: { accuserId: admin.id },
            data,
            session: sessionOf(admin, ['DOTS_ADMIN']),
        })
        expect(dot).toMatchObject({ userId: user.id, accuserId: admin.id, value: 2, reason: 'Kom for sent' })
    })

    test('are not given without a reason, nor with one of blanks alone', async () => {
        const [admin, user] = await Promise.all(['dotadmin3', 'dotuser3'].map(createUser))
        const give = (reason: string) => dotOperations.create({
            params: { accuserId: admin.id },
            data: { value: 1, reason, userId: user.id },
            session: sessionOf(admin, ['DOTS_ADMIN']),
        })

        for (const reason of ['', '   ']) {
            await expect(give(reason)).rejects.toMatchObject({
                errorCode: 'BAD DATA',
                parseError: { error: { issues: [{ path: ['reason'], message: 'Begrunnelse må fylles ut' }] } },
            })
        }
        expect(await prisma.dot.count({ where: { userId: user.id } })).toBe(0)

        expect(await give(' a ')).toMatchObject({ reason: 'a' })
    })

    test('do not have their reason emptied, and one stored without a reason can still have its number changed', async () => {
        const [admin, user] = await Promise.all(['dotadmin4', 'dotuser4'].map(createUser))
        const change = (id: number, data: { value?: number, reason?: string }) => dotOperations.update({
            params: { id },
            data,
            session: sessionOf(admin, ['DOTS_ADMIN']),
        })
        const { id } = await dotOperations.create({
            params: { accuserId: admin.id },
            data: { value: 1, reason: 'Glemte vakt', userId: user.id },
            session: sessionOf(admin, ['DOTS_ADMIN']),
        })

        for (const reason of ['', '   ']) {
            await expect(change(id, { value: 2, reason })).rejects.toMatchObject({
                errorCode: 'BAD DATA',
                parseError: { error: { issues: [{ path: ['reason'], message: 'Begrunnelse må fylles ut' }] } },
            })
        }
        expect(await prisma.dot.findUniqueOrThrow({ where: { id } })).toMatchObject({ value: 1, reason: 'Glemte vakt' })
        expect(await change(id, { value: 2, reason: ' Kom for sent ' })).toMatchObject({ value: 2, reason: 'Kom for sent' })

        const old = await prisma.dot.create({ data: { value: 1, reason: '', userId: user.id, accuserId: admin.id } })
        expect(await change(old.id, { value: 3 })).toMatchObject({ value: 3, reason: '' })
    })

    test('are changed and deleted by a dots admin alone', async () => {
        const [admin, user] = await Promise.all(['dotadmin2', 'dotuser2'].map(createUser))
        const { id } = await dotOperations.create({
            params: { accuserId: admin.id },
            data: { value: 1, reason: 'Glemte vakt', userId: user.id },
            session: sessionOf(admin, ['DOTS_ADMIN']),
        })

        await expect(dotOperations.update({ params: { id }, data: { value: 3 }, session: sessionOf(user) }))
            .rejects.toThrow(Smorekopp)
        await expect(dotOperations.destroy({ params: { id }, session: sessionOf(user) })).rejects.toThrow(Smorekopp)

        await dotOperations.update({ params: { id }, data: { value: 3 }, session: sessionOf(admin, ['DOTS_ADMIN']) })
        expect(await prisma.dot.findUniqueOrThrow({ where: { id } })).toMatchObject({ value: 3 })
        await dotOperations.destroy({ params: { id }, session: sessionOf(admin, ['DOTS_ADMIN']) })
        expect(await prisma.dot.findUnique({ where: { id } })).toBeNull()
    })
})

function sessionOf(user: UserFiltered, permissions: Permission[] = []) {
    return testSession({ memberships: [], permissions, user })
}

function createUser(username: string) {
    return prisma.user.create({
        data: {
            username,
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
}
