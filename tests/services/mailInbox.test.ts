import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { mailInboxOperations } from '@/services/mail/inbox/operations'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { userOperations } from '@/services/users/operations'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { UserFiltered } from '@/services/users/types'

const ownedByNoOne = { create: { requirements: { create: [{}] } } }

const LIST_ADDRESS = 'test-list-inbox@omega.ntnu.no'
const GROUP_ADDRESS = 'test-group-inbox@omega.ntnu.no'

let onList: UserFiltered
let inGroup: UserFiltered
let stranger: UserFiltered
let groupId: number
let order: number

async function createTestUser(username: string) {
    return userOperations.create({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
        bypassAuth: true,
    })
}

/** As the session looks once the user's memberships are in the JWT. */
function sessionOf(user: UserFiltered, groupIds: number[] = []) {
    return Session.fromJsObject({
        user,
        permissions: [],
        memberships: groupIds.map(id => ({ groupId: id, admin: false, active: true, order })),
    })
}

beforeAll(async () => {
    [onList, inGroup, stranger] = await Promise.all([
        createTestUser('test-inbox-list'),
        createTestUser('test-inbox-group'),
        createTestUser('test-inbox-stranger'),
    ])
    order = (await omegaOrderOperations.readCurrent({ bypassAuth: true })).order
    groupId = (await manualGroupOperations.create({
        data: { name: 'Innboksgruppe', shortName: 'innboks-test' },
        bypassAuth: true,
    })).groupId
    await prisma.membership.create({ data: { groupId, userId: inGroup.id, order, active: true, admin: false } })

    // One alias reaching its user directly, one reaching its user through the group.
    await prisma.mailAlias.create({
        data: {
            address: LIST_ADDRESS,
            ownerVisibility: ownedByNoOne,
            mailingLists: { create: { mailingList: { create: {
                name: 'test-list-inbox',
                ownerVisibility: ownedByNoOne,
                users: { create: { userId: onList.id } },
            } } } },
            inboundMails: { create: { fromAddress: 'sender@example.com', subject: 'Leie av Lophtet' } },
        },
    })
    await prisma.mailAlias.create({
        data: {
            address: GROUP_ADDRESS,
            ownerVisibility: ownedByNoOne,
            mailingLists: { create: { mailingList: { create: {
                name: 'test-group-inbox',
                ownerVisibility: ownedByNoOne,
                groups: { create: { groupId } },
            } } } },
        },
    })
})

describe('alias inbox access', () => {
    test('a user on the mailing list sees the alias and can read its mail', async () => {
        const session = sessionOf(onList)

        const aliases = await mailInboxOperations.readAliases({ session })
        expect(aliases.map(alias => alias.address)).toEqual([LIST_ADDRESS])
        const mails = await mailInboxOperations.readMails({ params: { address: LIST_ADDRESS }, session })
        expect(mails).toHaveLength(1)
    })

    test('an active group member sees the alias the group is on', async () => {
        const session = sessionOf(inGroup, [groupId])

        const aliases = await mailInboxOperations.readAliases({ session })
        expect(aliases.map(alias => alias.address)).toEqual([GROUP_ADDRESS])
        await expect(mailInboxOperations.readMails({ params: { address: GROUP_ADDRESS }, session }))
            .resolves.toEqual([])
    })

    test('someone the alias does not forward to sees nothing and is refused', async () => {
        const session = sessionOf(stranger)

        expect(await mailInboxOperations.readAliases({ session })).toEqual([])
        await expect(mailInboxOperations.readMails({ params: { address: LIST_ADDRESS }, session }))
            .rejects.toThrow(Smorekopp)
        await expect(mailInboxOperations.readAlias({ params: { address: 'test-missing@omega.ntnu.no' }, session }))
            .rejects.toThrow(Smorekopp)
    })

    test('search finds mail by subject, case-insensitively', async () => {
        const session = sessionOf(onList)

        const hits = await mailInboxOperations.readMails({
            params: { address: LIST_ADDRESS, search: 'lophtet' },
            session,
        })
        expect(hits).toHaveLength(1)
        const misses = await mailInboxOperations.readMails({
            params: { address: LIST_ADDRESS, search: 'budsjett' },
            session,
        })
        expect(misses).toEqual([])
    })
})
