import { createChatSpace } from 'tests/chatSpaces'
import { activeMembersOf, testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { canSeeEvent } from '@/services/events/auth'
import { accessOfEvent } from '@/services/events/access'
import { whoCanSeeEventWhere } from '@/services/events/notifications/access'
import { eventOperations } from '@/services/events/operations'
import { eventQuotaOperations } from '@/services/events/quotas/operations'
import { eventVariantOperations } from '@/services/events/variants/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { newOmbulNotificationChannel } from '@/services/ombul/newOmbulNotificationChannel'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'
import { readAccessibleChannelIds, readChannelAccess } from '@/services/notifications/channels/access'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOn } from '@/services/notifications/constants'
import {
    notificationDispatchIncluder,
    readChannelChainIds,
    recipientsWhere,
} from '@/services/notifications/methods/recipients'
import { permissionOperations } from '@/services/permissions/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { Smorekopp } from '@/services/error'
import { afterEach, beforeEach, describe, expect, test } from '@jest/globals'
import type { EventCanView, Permission } from '@/prisma-generated-pn-types'
import type { VisibilityRequirement } from '@/services/visibility/types'
import type { UserFiltered } from '@/services/users/types'

const HOUR = 60 * 60 * 1000
const everyMethod = { email: true, emailWeekly: true, push: true, feed: true }
const noAccess = new Smorekopp('UNAUTHORIZED', 'Du har ikke tilgang til varslingskanalen')

const eventIds: number[] = []
const groupIds: number[] = []
const channelIds: number[] = []
const spaceIds: number[] = []
let member: UserFiltered
let outsider: UserFiltered
let groupId: number

beforeEach(async () => {
    member = await createUser('test-access-member')
    outsider = await createUser('test-access-outsider')
    groupId = await createGroupOf(member.id)
})

afterEach(async () => {
    await prisma.notification.deleteMany({ where: { title: { startsWith: 'test-access' } } })
    await Promise.all(eventIds.map(id => eventOperations.destroy.internalCall({ params: { id } })))
    await Promise.all(channelIds.map(id => manualNotificationChannelOperations.destroy.internalCall({ params: { id } })))
    await prisma.chatSpace.deleteMany({ where: { id: { in: spaceIds } } })
    await prisma.membership.deleteMany({ where: { groupId: { in: groupIds } } })
    await prisma.chatUser.deleteMany({ where: { user: { username: { startsWith: 'test-access' } } } })
    await prisma.user.deleteMany({ where: { username: { startsWith: 'test-access' } } })
    await prisma.group.deleteMany({ where: { id: { in: groupIds } } })
    ;[eventIds, groupIds, channelIds, spaceIds].forEach(ids => { ids.length = 0 })
})

describe('the access to a channel', () => {
    test('of one with a permission is held through a group or by default', async () => {
        await prisma.defaultPermission.deleteMany({ where: { permission: 'OMBUL_USE' } })
        const { id } = await newOmbulNotificationChannel.read.internalCall({})
        expect(await whoHasAccess(id)).toEqual([])

        await prisma.groupPermission.create({ data: { groupId, permission: 'OMBUL_USE' } })
        expect(await whoHasAccess(id)).toEqual([member.id])

        await prisma.defaultPermission.create({ data: { permission: 'OMBUL_USE' } })
        try {
            expect(await whoHasAccess(id)).toEqual([member.id, outsider.id])
        } finally {
            await prisma.defaultPermission.delete({ where: { permission: 'OMBUL_USE' } })
        }
    })

    test('of a manual channel with a visibility is theirs who pass it, who alone are offered it and sent to', async () => {
        const root = await rootNotificationChannel.read.internalCall({})
        const { id: channelId } = await createManualChannel(root.id, [{ conditions: [activeMembersOf(groupId)] }])
        await subscribe([member, outsider], channelId)
        expect(await whoHasAccess(channelId)).toEqual([member.id])
        expect(await recipientsOf(channelId)).toEqual([member.id])
        expect(await recipientsOf(channelId, [outsider.id])).toEqual([])
        const { channels } = await notificationSubscriptionOperations.readChannels.internalCall({
            params: { userId: outsider.id },
        })
        expect(channels.map(channel => channel.id)).not.toContain(channelId)
    })

    test('of a manual channel is every user\'s, also under one that is not', async () => {
        const ombul = await newOmbulNotificationChannel.read.internalCall({})
        expect(await whoHasAccess((await createManualChannel(ombul.id)).id)).toEqual([member.id, outsider.id])
    })

    test('of the channels of a chat space is its members\', until it is destroyed', async () => {
        const chatUser = await prisma.chatUser.create({ data: { userId: member.id, localpart: 'test-access-member' } })
        const space = await createChatSpace({ name: 'test-access', memberChatUserIds: [chatUser.id] })
        spaceIds.push(space.id)
        expect(await whoHasAccess(space.mentionsNotificationChannelId)).toEqual([member.id])
        expect(await whoHasAccess(space.allNotificationChannelId)).toEqual([member.id])

        await prisma.chatSpace.update({ where: { id: space.id }, data: { destroyedAt: new Date() } })
        expect(await whoHasAccess(space.allNotificationChannelId)).toEqual([])
    })

    test.each<{ name: string, canBeViewedBy: EventCanView, quota: VisibilityRequirement[] }>([
        { name: 'for all', canBeViewedBy: 'ALL', quota: [{ conditions: [] }] },
        { name: 'with a quota for everyone', canBeViewedBy: 'CAN_REGISTER', quota: [] },
    ])('of the channels of an event $name is every user\'s, whoever is registered', async setup => {
        const event = await createEvent(setup)
        const channelsOfEvent = [
            event.notificationChannelId, event.infoNotificationChannelId, event.generalNotificationChannelId,
        ]
        for (const id of channelsOfEvent) expect(await whoHasAccess(id)).toEqual([member.id, outsider.id])

        await eventRegistrationOperations.createAsAdmin.internalCall({
            params: { eventId: event.id },
            data: { userId: member.id },
        })
        for (const id of channelsOfEvent) expect(await whoHasAccess(id)).toEqual([member.id, outsider.id])
    })

    test('of the channels of an event is theirs who see it, and theirs who are registered', async () => {
        const event = await createEvent({
            canBeViewedBy: 'CAN_REGISTER',
            quota: [{ conditions: [activeMembersOf(groupId)] }],
        })
        const channelsOfEvent = [
            event.notificationChannelId, event.infoNotificationChannelId, event.generalNotificationChannelId,
        ]
        for (const id of channelsOfEvent) expect(await whoHasAccess(id)).toEqual([member.id])

        await eventRegistrationOperations.createAsAdmin.internalCall({
            params: { eventId: event.id },
            data: { userId: outsider.id },
        })
        for (const id of channelsOfEvent) expect(await whoHasAccess(id)).toEqual([member.id, outsider.id])

        await prisma.event.update({ where: { id: event.id }, data: { published: false } })
        for (const id of channelsOfEvent) expect(await whoHasAccess(id)).toEqual([outsider.id])
    })
})

type SeeingCase = {
    name: string,
    canBeViewedBy: EventCanView,
    published: boolean,
    quota: () => VisibilityRequirement[],
    administrators?: () => VisibilityRequirement[],
    creator?: true,
    permission?: Permission,
    seenBy: () => UserFiltered[],
}

describe('the filter of who sees an event', () => {
    const forEveryone = (): VisibilityRequirement[] => []
    const forGroup = (): VisibilityRequirement[] => [{ conditions: [activeMembersOf(groupId)] }]
    const forNoOne = (): VisibilityRequirement[] => [{ conditions: [] }]
    const forThoseWhoRegister = { canBeViewedBy: 'CAN_REGISTER', published: true } as const
    const draft = { canBeViewedBy: 'ALL', published: false, quota: forNoOne } as const
    const cases: SeeingCase[] = [
        { name: 'for all', canBeViewedBy: 'ALL', published: true, quota: forGroup, seenBy: () => [member, outsider] },
        { name: 'for a quota', ...forThoseWhoRegister, quota: forGroup, seenBy: () => [member] },
        { name: 'for a quota for everyone', ...forThoseWhoRegister, quota: forEveryone, seenBy: () => [member, outsider] },
        { name: 'for no one', ...forThoseWhoRegister, quota: forNoOne, seenBy: () => [] },
        { name: 'a draft', ...draft, quota: forGroup, seenBy: () => [] },
        { name: 'a draft with administrators', ...draft, administrators: forGroup, seenBy: () => [member] },
        { name: 'a draft its creator holds', ...draft, creator: true, seenBy: () => [outsider] },
        { name: 'a draft, with EVENT_ADMIN', ...draft, permission: 'EVENT_ADMIN', seenBy: () => [member] },
    ]

    test.each(cases)('says the same as canSeeEvent: $name', async setup => {
        if (setup.permission) await prisma.groupPermission.create({ data: { groupId, permission: setup.permission } })
        const event = await createEvent({
            canBeViewedBy: setup.canBeViewedBy,
            quota: setup.quota(),
            administrators: setup.administrators?.(),
        })
        await prisma.event.update({
            where: { id: event.id },
            data: { published: setup.published, createdById: setup.creator ? outsider.id : null },
        })
        const access = await accessOfEvent(prisma, event.id)
        const defaultPermissions = await permissionOperations.readDefaultPermissions.internalCall({})
        const inFilter = await prisma.user.findMany({
            where: {
                AND: [{ id: { in: [member.id, outsider.id] } }, whoCanSeeEventWhere(access, defaultPermissions)],
            },
            select: { id: true },
        })
        const sessions = await Promise.all([member, outsider].map(sessionOf))
        const passing = sessions.filter(session => canSeeEvent.data(access).auth(session).authorized)

        const expected = setup.seenBy().map(user => user.id).sort()
        expect(inFilter.map(user => user.id).sort()).toEqual(expected)
        expect(passing.map(session => session.user?.id).sort()).toEqual(expected)
    })
})

describe('subscribing', () => {
    test('to the channels of an event for all is open to one who is not registered', async () => {
        const event = await createEvent({ canBeViewedBy: 'ALL', quota: [{ conditions: [activeMembersOf(groupId)] }] })
        await expect(notificationSubscriptionOperations.update({
            params: { userId: outsider.id, channelId: event.generalNotificationChannelId },
            data: { ...everyMethod, includeChildren: false },
            session: testSession({ user: outsider }),
        })).resolves.toMatchObject({ userId: outsider.id })
    })

    test('takes access to the channel, but for those who administrate notifications', async () => {
        await prisma.defaultPermission.deleteMany({ where: { permission: 'OMBUL_USE' } })
        await prisma.groupPermission.create({ data: { groupId, permission: 'OMBUL_USE' } })
        const { id: channelId } = await newOmbulNotificationChannel.read.internalCall({})
        const save = (user: UserFiltered, session = testSession({ user })) => notificationSubscriptionOperations.update({
            params: { userId: user.id, channelId },
            data: { ...everyMethod, includeChildren: false },
            session,
        })

        await expect(save(outsider)).rejects.toThrow(noAccess)
        await expect(save(member)).resolves.toMatchObject({ channelId, userId: member.id })
        await expect(save(outsider, testSession({ user: member }))).rejects.toThrow()
        await expect(save(outsider, testSession({ user: member, permissions: ['NOTIFICATION_ADMIN'] })))
            .resolves.toMatchObject({ channelId, userId: outsider.id })
    })

    test('is offered to the special and manual channels the user has access to', async () => {
        await prisma.defaultPermission.deleteMany({ where: { permission: 'OMBUL_USE' } })
        await prisma.groupPermission.create({ data: { groupId, permission: 'OMBUL_USE' } })
        const ombul = await newOmbulNotificationChannel.read.internalCall({})
        const root = await rootNotificationChannel.read.internalCall({})
        const manual = await createManualChannel(root.id)
        const event = await createEvent({ canBeViewedBy: 'ALL', quota: [] })
        const offered = async (user: UserFiltered) => {
            const { channels, subscriptions } = await notificationSubscriptionOperations.readChannels({
                params: { userId: user.id },
                session: testSession({ user }),
            })
            const ids = channels.map(channel => channel.id)
            expect(subscriptions.map(subscription => subscription.channelId).sort()).toEqual([...ids].sort())
            return ids
        }

        expect(await offered(member)).toEqual(expect.arrayContaining([root.id, manual.id, ombul.id]))
        const offeredOutsider = await offered(outsider)
        expect(offeredOutsider).toEqual(expect.arrayContaining([root.id, manual.id]))
        expect(offeredOutsider).not.toContain(ombul.id)
        expect(offeredOutsider).not.toContain(event.notificationChannelId)
    })
})

describe('a notification', () => {
    test('of an event for all reaches the subscribers who are not registered', async () => {
        const event = await createEvent({ canBeViewedBy: 'ALL', quota: [{ conditions: [activeMembersOf(groupId)] }] })
        const root = await rootNotificationChannel.read.internalCall({})
        await subscribe([member, outsider], root.id)
        expect(await recipientsOf(event.notificationChannelId)).toEqual([member.id, outsider.id])
    })

    test('is sent to a subscriber while they have access', async () => {
        const event = await createEvent({
            canBeViewedBy: 'CAN_REGISTER',
            quota: [{ conditions: [activeMembersOf(groupId)] }],
        })
        await subscribe([member, outsider], event.generalNotificationChannelId)
        const recipients = () => recipientsOf(event.generalNotificationChannelId)
        expect(await recipients()).toEqual([member.id])

        await prisma.membership.updateMany({ where: { groupId }, data: { active: false } })
        expect(await recipients()).toEqual([])
        await prisma.membership.updateMany({ where: { groupId }, data: { active: true } })
        expect(await recipients()).toEqual([member.id])
    })

    test('that names its users reaches them without access in the info channel of an event alone', async () => {
        const event = await createEvent({ canBeViewedBy: 'CAN_REGISTER', quota: [{ conditions: [] }] })
        await subscribe([outsider], event.infoNotificationChannelId)
        await subscribe([outsider], event.generalNotificationChannelId)

        expect(await recipientsOf(event.infoNotificationChannelId, [outsider.id])).toEqual([outsider.id])
        expect(await recipientsOf(event.infoNotificationChannelId)).toEqual([])
        expect(await recipientsOf(event.generalNotificationChannelId, [outsider.id])).toEqual([])
    })
})

async function createUser(username: string): Promise<UserFiltered> {
    return await prisma.user.create({
        data: {
            username,
            email: `${username}@test.test`,
            firstname: 'Test',
            lastname: 'Testesen',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
}

async function createGroupOf(userId: number) {
    const { order } = await omegaOrderOperations.readCurrent.internalCall({})
    const group = await prisma.group.create({
        data: { groupType: 'MANUAL_GROUP', order, memberships: { create: { userId, admin: false, active: true, order } } },
    })
    groupIds.push(group.id)
    return group.id
}

async function createManualChannel(parentId: number, visibilityRequirements: VisibilityRequirement[] = []) {
    const channel = await manualNotificationChannelOperations.create.internalCall({
        data: {
            name: 'test-access',
            description: '',
            parentId,
            availableMethods: allNotificationMethodsOn,
            visibilityRequirements,
        },
    })
    channelIds.push(channel.id)
    return channel
}

/** A published event with one quota, and no administrators unless given. */
async function createEvent({ canBeViewedBy, quota, administrators }: {
    canBeViewedBy: EventCanView,
    quota: VisibilityRequirement[],
    administrators?: VisibilityRequirement[],
}) {
    const event = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'test-access',
            location: 'Lophtet',
            eventStart: new Date(Date.now() + HOUR),
            eventEnd: new Date(Date.now() + 2 * HOUR),
            canBeViewedBy,
            takesRegistration: false,
            waitingList: false,
            tagIds: [],
            visibilityAdminRequirements: administrators ?? [{ conditions: [] }],
        },
    })
    eventIds.push(event.id)
    const variant = await eventVariantOperations.internal.create.internalCall({
        params: { eventId: event.id },
        data: { name: 'Påmelding', registrationStart: new Date(), registrationEnd: new Date(Date.now() + HOUR) },
    })
    await eventQuotaOperations.internal.create.internalCall({
        params: { variantId: variant.id },
        data: { name: 'Kvote', places: 5, visibilityRequirements: quota },
    })
    return await prisma.event.update({ where: { id: event.id }, data: { published: true } })
}

/** Those of the test's users with access to the channel. */
async function whoHasAccess(channelId: number) {
    const channel = await prisma.notificationChannel.findUniqueOrThrow({ where: { id: channelId } })
    const users = [member.id, outsider.id]
    const accessible = await Promise.all(users.map(userId => readAccessibleChannelIds(prisma, userId, [channel])))
    return users.filter((_, index) => accessible[index].has(channelId))
}

async function sessionOf(user: UserFiltered) {
    const [permissions, memberships] = await Promise.all([
        permissionOperations.readPermissionsOfUser.internalCall({ params: { userId: user.id } }),
        prisma.membership.findMany({
            where: { userId: user.id },
            select: { groupId: true, active: true, order: true, admin: true },
        }),
    ])
    return testSession({ user, permissions, memberships })
}

async function subscribe(users: UserFiltered[], channelId: number) {
    await Promise.all(users.map(user => prisma.notificationSubscription.create({
        data: {
            user: { connect: { id: user.id } },
            channel: { connect: { id: channelId } },
            methods: { create: everyMethod },
        },
    })))
}

async function recipientsOf(channelId: number, targetUserIds: number[] = []) {
    const notification = await prisma.notification.create({
        data: {
            channelId,
            title: 'test-access',
            message: 'Who gets this?',
            usersTargeted: { connect: targetUserIds.map(id => ({ id })) },
        },
        include: notificationDispatchIncluder,
    })
    const defaultPermissions = await permissionOperations.readDefaultPermissions.internalCall({})
    const chainIds = await readChannelChainIds(prisma, channelId)
    const access = await readChannelAccess({ prisma, channel: notification.channel, defaultPermissions })
    const recipients = await prisma.user.findMany({
        where: recipientsWhere(notification, 'email', defaultPermissions, chainIds, access),
        select: { id: true },
        orderBy: { id: 'asc' },
    })
    return recipients.map(user => user.id)
}
