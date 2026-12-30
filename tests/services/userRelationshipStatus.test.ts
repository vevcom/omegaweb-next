import { insertTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { Smorekopp } from '@/services/error'
import { userOperations } from '@/services/users/operations'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { Page } from '@/lib/paging/types'
import type { Permission, RelationshipStatus } from '@/prisma-generated-pn-types'
import type { UserCursor, UserDetails } from '@/services/users/types'

const single = ['single-a', 'single-b', 'single-c', 'single-d', 'single-e']
const students: Record<string, RelationshipStatus> = {
    ...Object.fromEntries(single.map(username => [username, 'SINGLE'])),
    'single-taken': 'TAKEN',
    'single-unsaid': 'NOT_SPECIFIED',
}

type UserPage = Page<number, UserCursor>

const start: UserPage = { pageSize: 10, page: 0, cursor: null }

beforeAll(async () => {
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    const studentGroups = [
        await prisma.class.findUniqueOrThrow({ where: { level: 'ONE' }, select: { groupId: true } }),
        await prisma.omegaMembershipGroup.findUniqueOrThrow({
            where: { omegaMembershipLevel: 'SYSKEN' },
            select: { groupId: true },
        }),
    ]
    // The names tie, so the cursor goes by all its keys.
    const named = { firstname: 'Sivil', lastname: 'Status' }
    for (const [username, relationshipStatus] of Object.entries(students)) {
        const { id } = await insertTestUser(username, { ...named, relationshipStatus })
        await prisma.membership.createMany({
            data: studentGroups.map(({ groupId }) => ({ userId: id, groupId, order, active: true, admin: false })),
        })
    }
    await insertTestUser('single-graduated', { ...named, relationshipStatus: 'SINGLE' })
    await insertTestUser('single-archived', { ...named, relationshipStatus: 'SINGLE', archived: true })
})

function paging(details: Partial<UserDetails>, page: UserPage = start) {
    return { paging: { page, details: { partOfName: 'single-', groups: [], ...details } } }
}

function sessionOf(...permissions: Permission[]) {
    return testSession({ permissions })
}

describe('the lists of those whose profile the reader may open', () => {
    test('show the status, and filter by it, to a member', async () => {
        const session = sessionOf('USERS_USE')
        const users = await userOperations.readPage({ params: paging({}), session })
        expect(Object.fromEntries(users.map(user => [user.username, user.relationshipStatus]))).toEqual(students)

        const taken = await userOperations.readPage({ params: paging({ relationshipStatus: 'TAKEN' }), session })
        expect(taken.map(user => user.username)).toEqual(['single-taken'])
    })

    test('go on under the filter from the last row of a page', async () => {
        const read = (page: UserPage) => userOperations.readPage({
            params: paging({ relationshipStatus: 'SINGLE' }, page),
            session: sessionOf('USERS_USE'),
        })
        const first = await read({ pageSize: 3, page: 0, cursor: null })
        const { firstname, lastname, username } = first[2]
        const second = await read({ pageSize: 3, page: 1, cursor: { firstname, lastname, username } })
        expect([first, second].map(users => users.map(user => user.username))).toEqual([single.slice(0, 3), single.slice(3)])
    })

    test('filter everyone not archived for a users admin', async () => {
        const users = await userOperations.readUnarchivedPage({
            params: paging({ relationshipStatus: 'SINGLE' }),
            session: sessionOf('USERS_ADMIN'),
        })
        expect(users.map(user => user.username)).toEqual([...single, 'single-graduated'])
        expect(users.map(user => user.relationshipStatus)).toEqual(users.map(() => 'SINGLE'))
    })

    test('refuse one who may not read profiles', async () => {
        const user = await insertTestUser('not-admitted')
        await expect(userOperations.readPage({
            params: paging({ relationshipStatus: 'SINGLE' }),
            session: testSession({ user, permissions: ['EVENT_ADMIN'] }),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
    })
})

describe('the lists of those whose profile the reader may not open', () => {
    const lists = [
        {
            list: 'the archived',
            found: 'single-archived',
            read: (details: Partial<UserDetails>) => userOperations.readArchivedPage({
                params: paging(details),
                session: sessionOf('USERS_ADMIN'),
            }),
        },
        {
            list: 'those another service picks from',
            found: 'single-a',
            read: (details: Partial<UserDetails>) => userOperations.internal.readPageOf.internalCall({
                params: { ...paging(details), withChatAccount: false },
            }),
        },
    ]

    test.each(lists)('$list are shown without the status, and are not filtered by it', async ({ found, read }) => {
        const users = await read({})
        expect(users.map(user => user.username)).toContain(found)
        users.forEach(user => expect(user).not.toHaveProperty('relationshipStatus'))

        await expect(read({ relationshipStatus: 'SINGLE' })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
    })
})

describe('the status of given users', () => {
    const idsOf = async (...usernames: string[]) => (await prisma.user.findMany({
        where: { username: { in: usernames } },
        select: { id: true },
        orderBy: { username: 'asc' },
    })).map(({ id }) => id)

    test('is read by a member, but for the archived', async () => {
        const userIds = await idsOf('single-a', 'single-archived', 'single-taken')
        expect(await userOperations.readRelationshipStatuses({ params: { userIds }, session: sessionOf('USERS_USE') }))
            .toEqual({ [userIds[0]]: 'SINGLE', [userIds[2]]: 'TAKEN' })
    })

    test('is not read by one who may not read profiles', async () => {
        const user = await insertTestUser('group-admin')
        await expect(userOperations.readRelationshipStatuses({
            params: { userIds: await idsOf('single-a') },
            session: testSession({ user, permissions: ['COMMITTEE_USE'] }),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
    })
})
