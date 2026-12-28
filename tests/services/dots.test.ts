import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { dotFreezePeriodOperations } from '@/services/dots/freezePeriods/operations'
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

    test('are read with who has them and who gave them, and expire later for a freeze period', async () => {
        const [admin, user] = await Promise.all(['dotadmin8', 'dotuser8'].map(createUser))
        const session = sessionOf(admin, ['DOTS_ADMIN'])
        const read = (onlyActive: boolean) => dotOperations.readForUser({ params: { userId: user.id, onlyActive }, session })
        const day = 24 * 60 * 60 * 1000
        const now = Date.now()
        const dot = { value: 1, reason: 'Glemte vakt', userId: user.id, accuserId: admin.id }
        await prisma.dot.createMany({ data: [
            { ...dot, createdAt: new Date(now - 40 * day) },
            { ...dot, createdAt: new Date(now) },
        ] })
        expect(await read(false)).toHaveLength(2)
        expect(await read(true)).toMatchObject([
            { valueLeft: 1, user: { username: 'dotuser8' }, accuser: { username: 'dotadmin8' } },
        ])

        const early = { start: new Date(now - 39 * day), end: new Date(now - 19 * day), reason: 'Jul' }
        const late = { start: new Date(now + day), end: new Date(now + 3 * day), reason: 'Påske' }
        const { id } = await dotFreezePeriodOperations.create({ data: early, session })
        await dotFreezePeriodOperations.create({ data: early, session })
        const changed = await dotFreezePeriodOperations.update({ params: { id }, data: late, session })
        expect(changed).toMatchObject(late)
        expect(await dotFreezePeriodOperations.readAll({ session })).toMatchObject([late, early])
        expect(await read(true)).toHaveLength(2)

        await dotFreezePeriodOperations.destroy({ params: { id }, session })
        expect(await dotFreezePeriodOperations.readAll({ session })).toMatchObject([early])
    })

    test('and freeze periods that do not exist are neither changed nor deleted', async () => {
        const session = testSession({ memberships: [], permissions: ['DOTS_ADMIN'], user: await createUser('dotadmin7') })
        const params = { id: -1 }
        const period = { start: new Date(0), end: new Date(1), reason: '' }

        for (const call of [
            dotOperations.update({ params, data: { value: 3 }, session }),
            dotOperations.destroy({ params, session }),
            dotFreezePeriodOperations.update({ params, data: period, session }),
            dotFreezePeriodOperations.destroy({ params, session }),
        ]) {
            await expect(call).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
        }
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
