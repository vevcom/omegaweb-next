import { prisma } from '@/prisma-pn-client-instance'
import { groupOperations } from '@/services/groups/operations'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { userOperations } from '@/services/users/operations'
import { expectNotFound } from 'tests/expectNotFound'
import { beforeEach, describe, expect, test } from '@jest/globals'

let counter = 0
let groupId: number
let order: number

async function createUser() {
    const username = `gruppemedlem${++counter}`
    const { id } = await userOperations.create.internalCall({
        data: { username, email: `${username}@example.com`, firstname: 'Test', lastname: 'Testesen' },
    })
    return id
}

const add = (userIds: number[], atOrder = order) => manualGroupOperations.addMembers.internalCall({
    params: { groupId, order: atOrder },
    data: { userIds },
})

beforeEach(async () => {
    const group = await manualGroupOperations.create.internalCall({
        data: { name: `Medlemsgruppe ${++counter}`, shortName: `medlemsgruppe-${counter}` },
    })
    groupId = group.groupId
    order = (await prisma.group.findUniqueOrThrow({ where: { id: groupId } })).order
})

describe('the members of a group', () => {
    test('are listed and counted without the archived, and listed by whether they are active when asked', async () => {
        const [active, removed, archived] = [await createUser(), await createUser(), await createUser()]
        await add([active, removed, archived])
        await manualGroupOperations.removeMembers.internalCall({ params: { groupId }, data: { userIds: [removed] } })
        await userOperations.archive.internalCall({ params: { id: archived } })

        const listed = async (isActive?: boolean) => (
            await manualGroupOperations.readMembers.internalCall({ params: { groupId, active: isActive } })
        ).map(({ userId }) => userId)
        expect(await listed()).toEqual([active, removed])
        expect(await listed(true)).toEqual([active])
        expect(await listed(false)).toEqual([removed])

        const expanded = await manualGroupOperations.readExpanded.internalCall({})
        expect(expanded.find(({ id }) => id === groupId)).toMatchObject({ members: 1 })
    })

    test('set the first order of the group, which is its own when it has had none', async () => {
        const firstOrder = async () => (
            await manualGroupOperations.readExpanded.internalCall({})
        ).find(({ id }) => id === groupId)?.firstOrder
        expect(await firstOrder()).toBe(order)

        const member = await createUser()
        await add([member])
        await add([member], order - 2)
        expect(await firstOrder()).toBe(order - 2)
    })

    test('are changed one by one, and one who is no member of the order is not found', async () => {
        const [member, other] = [await createUser(), await createUser()]
        await add([member, other])
        await add([member], order - 1)
        const { setMemberAdmin, setMemberTitle, destroyMembership } = manualGroupOperations

        const params = { groupId }
        await setMemberAdmin.internalCall({ params, data: { userId: member, admin: true } })
        await setMemberTitle.internalCall({ params, data: { userId: member, title: 'Leder' } })
        const members = await manualGroupOperations.readMembers.internalCall({ params })
        expect(members.filter(({ admin }) => admin).map(row => [row.userId, row.order])).toEqual([[member, order]])
        expect(members.filter(({ title }) => title === 'Leder').map(row => [row.userId, row.order]))
            .toEqual([[member, order]])

        const earlier = { groupId, order: order - 1 }
        await expectNotFound(
            () => setMemberAdmin.internalCall({ params: earlier, data: { userId: other, admin: true } }),
            () => setMemberTitle.internalCall({ params: earlier, data: { userId: other, title: 'Leder' } }),
            () => destroyMembership.internalCall({ params: earlier, data: { userId: other } }),
        )
    })
})

test('the memberships a user has held in groups of a type come newest order first', async () => {
    const userId = await createUser()
    for (const atOrder of [order - 1, order, order - 2]) await add([userId], atOrder)

    const memberships = await manualGroupOperations.readMembershipsOfUser.internalCall({ params: { userId } })

    expect(memberships.map(membership => membership.order)).toEqual([order, order - 1, order - 2])
    expect(memberships[0].groupName).toBe(`Medlemsgruppe ${counter - 1}`)
})

test('a group that does not exist is not destroyed, but not found', async () => {
    await expectNotFound(() => groupOperations.destroy.internalCall({ params: { groupId: 0 } }))
})
