import { prisma } from '@/prisma-pn-client-instance'
import { groupTypesMigratedStraightAway } from '@/services/omegaOrder/constants'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { userOperations } from '@/services/users/operations'
import { testSession } from 'tests/utils'
import { expect, test } from '@jest/globals'
import type { ClassLevel } from '@/prisma-generated-pn-types'

const session = testSession({ permissions: ['OMEGA_ORDER_ADMIN', 'OMEGA_ORDER_USE'] })

test('omega increments once the classes are bumped, and takes along the groups that follow it straight away', async () => {
    const { order } = await omegaOrderOperations.readCurrent({ session })
    await prisma.group.updateMany({ data: { order } })
    await prisma.group.create({ data: { groupType: 'MANUAL_GROUP', order } })

    await addActiveMembership('GRADUATED', order - 1)
    expect(await unfulfilled()).toEqual([])

    const membership = await addActiveMembership('TWO', order - 1)
    expect(await unfulfilled()).toMatchObject([
        { key: 'CLASSES_BUMPED', detail: '1 aktive klassemedlemskap fra tidligere ordener' },
    ])
    await expect(omegaOrderOperations.create({ session })).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })

    await prisma.membership.updateMany({ where: membership, data: { active: false } })
    await omegaOrderOperations.create({ session })

    expect(await omegaOrderOperations.readCurrent({ session })).toMatchObject({ order: order + 1 })
    const [newest, second] = await omegaOrderOperations.readAll({ session })
    expect([newest.order, second.order]).toEqual([order + 1, order])

    const groups = await prisma.group.findMany({ select: { groupType: true, order: true } })
    expect(groups).toEqual(groups.map(({ groupType }) => ({
        groupType,
        order: groupTypesMigratedStraightAway.includes(groupType) ? order + 1 : order,
    })))

    const left = groups.filter(({ groupType }) => groupType === 'MANUAL_GROUP').length
    expect(await unfulfilled()).toContainEqual(
        expect.objectContaining({ key: 'GROUPS_MIGRATED_MANUAL_GROUP', detail: `${left} gjenstår` })
    )
    await expect(omegaOrderOperations.create({ session })).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
})

async function unfulfilled() {
    const requirements = await omegaOrderOperations.readRequirements({ session })
    return requirements.filter(requirement => !requirement.fulfilled)
}

async function addActiveMembership(level: ClassLevel, order: number) {
    const username = `klasse-${level.toLowerCase()}`
    const user = await userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
    const { groupId } = await prisma.class.findUniqueOrThrow({ where: { level } })
    const membership = { userId: user.id, groupId, order }
    await prisma.membership.create({ data: { ...membership, admin: false, active: true } })
    return membership
}
