import { prisma } from '@/prisma-pn-client-instance'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'
import { specialNotificationChannelOperations } from '@/services/notifications/channels/special/operations'
import { chatDirectAndGroupNotificationChannel } from '@/services/chat/directAndGroupNotificationChannel'
import { contactorNotificationChannel } from '@/services/careers/contactorNotificationChannel'
import { companyPresentationNotificationChannel } from '@/services/careers/companyPresentationNotificationChannel'
import { speedInterviewNotificationChannel } from '@/services/careers/speedInterviewNotificationChannel'
import { eventNotificationChannel } from '@/services/events/eventNotificationChannel'
import { eventNotificationOperations } from '@/services/events/notifications/operations'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { userOperations } from '@/services/users/operations'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'
import { allNotificationMethodsOn } from '@/services/notifications/constants'
import { Smorekopp } from '@/services/error'
import { activeMembersOf } from 'tests/utils'
import { afterAll, afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { VisibilityRequirement } from '@/services/visibility/types'
import type { ExpandedNotificationChannel, NotificationMethodGeneral } from '@/services/notifications/types'
import type { EventKind, Prisma } from '@/prisma-generated-pn-types'

const createdChannelIds: number[] = []

afterEach(async () => {
    await Promise.all(createdChannelIds.map(id => manualNotificationChannelOperations.destroy.internalCall({
        params: { id },
    })))
    createdChannelIds.length = 0
})

async function readRoot() {
    return specialNotificationChannelOperations.channels.ROOT.read.internalCall({})
}

async function createManualChannel(name: string, parentId: number, visibilityRequirements: VisibilityRequirement[] = []) {
    const channel = await manualNotificationChannelOperations.create.internalCall({
        data: {
            name,
            description: 'A channel made in a test',
            parentId,
            availableMethods: allNotificationMethodsOn,
            visibilityRequirements,
        },
    })
    createdChannelIds.push(channel.id)
    return channel
}

describe('the special and the manual notification channels', () => {
    test('a channel carries the purpose of the system that made it, and each system reads its own', async () => {
        const root = await readRoot()
        const manual = await createManualChannel('test-own-channels', root.id)
        expect(root.purpose).toBe('SPECIAL')
        expect(manual.purpose).toBe('MANUAL')

        const specials = await specialNotificationChannelOperations.readMany.internalCall({})
        expect(specials.every(channel => channel.purpose === 'SPECIAL')).toBe(true)
        expect(specials.map(channel => channel.id)).toContain(root.id)

        const manuals = await manualNotificationChannelOperations.readMany.internalCall({})
        expect(manuals.every(channel => channel.purpose === 'MANUAL')).toBe(true)
        expect(manuals.map(channel => channel.id)).toContain(manual.id)
        expect(manuals.map(channel => channel.id)).not.toContain(root.id)
    })

    test('a special channel is neither changed, deleted nor sent in through the manual system', async () => {
        const root = await readRoot()
        const disallowed = new Smorekopp('DISSALLOWED')

        await expect(manualNotificationChannelOperations.update.internalCall({
            params: { id: root.id },
            data: {
                name: 'Renamed root',
                description: '',
                parentId: root.id,
                mailAliasId: root.mailAliasId,
                availableMethods: allNotificationMethodsOn,
            },
        })).rejects.toThrow(disallowed)

        await expect(manualNotificationChannelOperations.destroy.internalCall({
            params: { id: root.id },
        })).rejects.toThrow(disallowed)

        await expect(manualNotificationChannelOperations.createNotification.internalCall({
            params: { channelId: root.id },
            data: { title: 'Not sent', message: 'This should never be created.' },
        })).rejects.toThrow(disallowed)

        expect((await readRoot()).name).toBe(root.name)
    })

    test('a manual channel is for every user until its visibility is set, which is deleted with it', async () => {
        const root = await readRoot()
        const group = await prisma.group.findFirstOrThrow()
        const requirements = [{ conditions: [activeMembersOf(group.id)] }]
        const accessOf = async (id: number) => (await manualNotificationChannelOperations.readMany.internalCall({}))
            .find(channel => channel.id === id)?.access
        const channel = await createManualChannel('test-visibility', root.id)
        expect(await accessOf(channel.id)).toBe('EVERY_USER')

        const setTo = (visibilityRequirements: VisibilityRequirement[]) => (
            manualNotificationChannelOperations.updateVisibility.internalCall({
                params: { id: channel.id },
                data: { visibilityRequirements },
            })
        )
        await setTo(requirements)
        expect(await accessOf(channel.id)).toEqual({ visibility: { requirements } })
        const { visibilityId } = await prisma.notificationChannel.findUniqueOrThrow({ where: { id: channel.id } })
        await setTo([])
        expect(await accessOf(channel.id)).toEqual({ visibility: { requirements: [] } })

        const child = await createManualChannel('test-visibility-child', channel.id, requirements)
        expect(await accessOf(child.id)).toEqual({ visibility: { requirements } })
        await expect(manualNotificationChannelOperations.destroy.internalCall({ params: { id: channel.id } }))
            .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await accessOf(channel.id)).toEqual({ visibility: { requirements: [] } })

        await manualNotificationChannelOperations.destroy.internalCall({ params: { id: child.id } })
        await manualNotificationChannelOperations.destroy.internalCall({ params: { id: channel.id } })
        createdChannelIds.length = 0
        expect(await prisma.visibility.count({
            where: { id: { in: [visibilityId ?? -1, child.visibilityId ?? -1] } },
        })).toBe(0)
    })

    test('of two visibilities set at once one is kept whole, and nothing is left of the other', async () => {
        const root = await readRoot()
        const groups = await prisma.group.findMany({ take: 2 })
        const channel = await createManualChannel('test-visibility-at-once', root.id)
        const before = await prisma.visibility.count()
        const requirementsOf = groups.map(group => [{ conditions: [activeMembersOf(group.id)] }])
        const setAtOnce = () => Promise.all(requirementsOf.map(visibilityRequirements => (
            manualNotificationChannelOperations.updateVisibility.internalCall({
                params: { id: channel.id },
                data: { visibilityRequirements },
            })
        )))
        const readAccess = async () => (await manualNotificationChannelOperations.readMany.internalCall({}))
            .find(candidate => candidate.id === channel.id)?.access
        const oneOfThem = requirementsOf.map(requirements => ({ visibility: { requirements } }))

        for (let round = 0; round < 3; round += 1) {
            await setAtOnce()
            expect(oneOfThem).toContainEqual(await readAccess())
            expect(await prisma.visibility.count()).toBe(before + 1)
        }
    })

    test('the visibility of a special channel is not set', async () => {
        const root = await readRoot()
        await expect(manualNotificationChannelOperations.updateVisibility.internalCall({
            params: { id: root.id },
            data: { visibilityRequirements: [] },
        })).rejects.toThrow(new Smorekopp('DISSALLOWED'))
    })

    test('a manual channel may sit under a special one and be sent in', async () => {
        const root = await readRoot()
        const channel = await createManualChannel('test-under-special', root.id)
        expect(channel.parentId).toBe(root.id)

        await expect(manualNotificationChannelOperations.createNotification.internalCall({
            params: { channelId: channel.id },
            data: { title: 'Sent in a manual channel', message: 'Nothing is created under NOTIFICATIONS_OFF.' },
        })).resolves.toEqual({ notification: null })
    })

    test('a notification takes its audience as requirements, which become a visibility of its own', async () => {
        const root = await readRoot()
        const channel = await createManualChannel('test-audience', root.id)
        const group = await prisma.group.findFirstOrThrow()
        const send = (requirements: VisibilityRequirement[]) =>
            manualNotificationChannelOperations.createNotification.internalCall({
                params: { channelId: channel.id },
                data: { title: 'To some', message: 'Only those in the group get this.', audience: { requirements } },
            })

        await expect(send([{ conditions: [] }])).rejects.toThrow(new Smorekopp('BAD DATA'))

        // The tests make no notifications, see tests/setup.ts, so that is lifted to see this one made.
        const notificationsOff = process.env.NOTIFICATIONS_OFF
        Reflect.deleteProperty(process.env, 'NOTIFICATIONS_OFF')
        try {
            const { notification: toSome } = await send([{ conditions: [activeMembersOf(group.id)] }])
            const { notification: toAll } = await send([])
            expect(toAll?.visibilityId).toBeNull()
            const visibility = await prisma.visibility.findUniqueOrThrow({
                where: { id: toSome?.visibilityId ?? -1 },
                include: { requirements: { include: { conditions: true } } },
            })
            expect(visibility.requirements.map(requirement => requirement.conditions.map(condition => condition.groupId)))
                .toEqual([[group.id]])

            // A channel with channels under it is not deleted, and then keeps its notifications as they were.
            const child = await createManualChannel('test-audience-child', channel.id)
            await expect(manualNotificationChannelOperations.destroy.internalCall({ params: { id: channel.id } }))
                .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
            expect(await prisma.visibility.findUnique({ where: { id: visibility.id } })).not.toBeNull()
            await manualNotificationChannelOperations.destroy.internalCall({ params: { id: child.id } })

            // Deleted, the channel takes its notifications and their visibilities with it.
            await manualNotificationChannelOperations.destroy.internalCall({ params: { id: channel.id } })
            createdChannelIds.length = 0
            expect(await prisma.visibility.findUnique({ where: { id: visibility.id } })).toBeNull()
            expect(await prisma.notification.count({ where: { id: { in: [toSome?.id ?? -1, toAll?.id ?? -1] } } })).toBe(0)
        } finally {
            if (notificationsOff === undefined) Reflect.deleteProperty(process.env, 'NOTIFICATIONS_OFF')
            else process.env.NOTIFICATIONS_OFF = notificationsOff
        }
    })

    test('a special channel is created from its config when it is missing', async () => {
        // One with nothing under it, which can be deleted.
        const before = await speedInterviewNotificationChannel.read.internalCall({})
        await prisma.notificationChannel.delete({ where: { id: before.id } })
        await prisma.notificationMethod.delete({ where: { id: before.availableMethodsId } })

        const recreated = await speedInterviewNotificationChannel.read.internalCall({})
        expect(recreated.id).not.toBe(before.id)
        expect(recreated).toMatchObject({
            special: null,
            eventKind: 'SPEED_INTERVIEW',
            purpose: 'SPECIAL',
            name: before.name,
            description: before.description,
            parentId: before.parentId,
            availableMethods: before.availableMethods,
        })
    })
})

describe('a manual channel offers only what its parent offers', () => {
    const madeHere: number[] = []
    const noWeekly = { email: true, emailWeekly: false, push: true, feed: false }
    const emailOnly = { email: true, emailWeekly: false, push: false, feed: false }
    const allButFeed = { ...allNotificationMethodsOn, feed: false }

    // Children first, since a channel with channels under it is not deleted.
    afterEach(async () => {
        for (const id of madeHere.reverse()) {
            await manualNotificationChannelOperations.destroy.internalCall({ params: { id } })
        }
        madeHere.length = 0
    })

    const create = async (name: string, parentId: number, availableMethods: NotificationMethodGeneral) => {
        const channel = await manualNotificationChannelOperations.create.internalCall({
            data: { name, description: '', parentId, availableMethods, visibilityRequirements: [] },
        })
        madeHere.push(channel.id)
        return channel
    }

    const update = (
        channel: ExpandedNotificationChannel,
        change: { name?: string, parentId?: number, availableMethods?: NotificationMethodGeneral },
        transaction?: Prisma.TransactionClient,
    ) => manualNotificationChannelOperations.update.internalCall({
        params: { id: channel.id },
        data: {
            name: change.name ?? channel.name,
            description: channel.description ?? '',
            parentId: change.parentId ?? channel.parentId,
            mailAliasId: channel.mailAliasId,
            availableMethods: change.availableMethods ?? channel.availableMethods,
        },
        prisma: transaction,
    })

    /** What `second` comes to when it is started while what `first` did is not yet committed. */
    const meanwhile = async (
        first: (transaction: Prisma.TransactionClient) => Promise<unknown>,
        second: () => Promise<unknown>,
    ) => {
        let outcome: Promise<unknown> = Promise.resolve()
        await prisma.$transaction(async transaction => {
            await first(transaction)
            outcome = second().then(() => 'saved', (error: unknown) => error)
            await new Promise(resolve => setTimeout(resolve, 500))
        })
        return await outcome
    }

    const refusedNaming = (...words: string[]) => expect.objectContaining({
        errorCode: 'BAD DATA',
        errors: [{
            path: ['availableMethods'],
            message: expect.stringMatching(new RegExp(words.join('.*'))),
        }],
    })

    /** Sets a channel's methods past the rule, as a row saved before it holds them. */
    const savedBeforeTheRule = (channel: ExpandedNotificationChannel, methods: NotificationMethodGeneral) =>
        prisma.notificationMethod.update({ where: { id: channel.availableMethodsId }, data: methods })

    test('a create offering a method its parent does not is refused, naming the method', async () => {
        const special = await chatDirectAndGroupNotificationChannel.read.internalCall({})
        await expect(create('test-rule-weekly', special.id, allNotificationMethodsOn))
            .rejects.toEqual(refusedNaming('tilbyr ikke ukentlig e-post'))
        await expect(create('test-rule-within', special.id, noWeekly))
            .resolves.toMatchObject({ parentId: special.id, availableMethods: noWeekly })

        const parent = await create('test-rule-manual-parent', (await readRoot()).id, emailOnly)
        await expect(create('test-rule-two', parent.id, allNotificationMethodsOn))
            .rejects.toEqual(refusedNaming('tilbyr ikke ukentlig e-post, push-varsel og feed'))
        await expect(create('test-rule-under-manual', parent.id, emailOnly)).resolves.toMatchObject({ parentId: parent.id })
        expect(await prisma.notificationChannel.count({ where: { name: { in: ['test-rule-weekly', 'test-rule-two'] } } }))
            .toBe(0)
    })

    test('a change of methods or of parent beyond what the parent offers is refused', async () => {
        const root = await readRoot()
        const special = await chatDirectAndGroupNotificationChannel.read.internalCall({})
        const underSpecial = await create('test-rule-methods', special.id, noWeekly)
        const underRoot = await create('test-rule-move', root.id, allNotificationMethodsOn)

        await expect(update(underSpecial, { availableMethods: allNotificationMethodsOn }))
            .rejects.toEqual(refusedNaming('ukentlig e-post'))
        await expect(update(underRoot, { parentId: special.id }))
            .rejects.toEqual(refusedNaming('ukentlig e-post'))
        expect(await prisma.notificationChannel.findUniqueOrThrow({
            where: { id: underRoot.id },
            include: { availableMethods: true },
        })).toMatchObject({ parentId: root.id, availableMethods: allNotificationMethodsOn })

        await expect(update(underSpecial, { availableMethods: emailOnly }))
            .resolves.toMatchObject({ availableMethods: emailOnly })
        await expect(update(underRoot, { parentId: special.id, availableMethods: noWeekly }))
            .resolves.toMatchObject({ parentId: special.id, availableMethods: noWeekly })
        await expect(update(underSpecial, { parentId: root.id, availableMethods: allNotificationMethodsOn }))
            .resolves.toMatchObject({ parentId: root.id, availableMethods: allNotificationMethodsOn })
    })

    test('a channel cannot turn off a method a manual channel right under it offers', async () => {
        const parent = await create('test-rule-narrowed', (await readRoot()).id, allNotificationMethodsOn)
        await create('test-rule-child-push', parent.id, noWeekly)
        await create('test-rule-child-email', parent.id, emailOnly)

        await expect(update(parent, { availableMethods: { email: false, emailWeekly: true, push: false, feed: false } }))
            .rejects.toEqual(refusedNaming(
                'under denne', '«test-rule-child-email» \\(e-post\\), «test-rule-child-push» \\(e-post og push-varsel\\)',
            ))
        await expect(update(parent, { availableMethods: { email: true, emailWeekly: true, push: false, feed: false } }))
            .rejects.toEqual(refusedNaming('«test-rule-child-push» \\(push-varsel\\)'))
        expect((await prisma.notificationMethod.findUniqueOrThrow({ where: { id: parent.availableMethodsId } })).push)
            .toBe(true)

        await expect(update(parent, { availableMethods: noWeekly })).resolves.toMatchObject({ availableMethods: noWeekly })
    })

    test('a channel whose manual child was saved offering more is refused only what it turns off of it', async () => {
        const parent = await create('test-rule-old-parent', (await readRoot()).id, allNotificationMethodsOn)
        const child = await create('test-rule-old-child', parent.id, {
            email: false, emailWeekly: true, push: true, feed: false,
        })
        const saved = { email: true, emailWeekly: true, push: false, feed: false }
        await savedBeforeTheRule(parent, saved)

        await expect(update(parent, { name: 'test-rule-old-parent-renamed', availableMethods: saved }))
            .resolves.toMatchObject({ name: 'test-rule-old-parent-renamed' })
        await expect(update(parent, { availableMethods: { email: true, emailWeekly: false, push: false, feed: false } }))
            .rejects.toEqual(refusedNaming(`«${child.name}» \\(ukentlig e-post\\)`))
        await expect(update(parent, { availableMethods: { email: false, emailWeekly: true, push: false, feed: false } }))
            .resolves.toMatchObject({ availableMethods: { email: false, emailWeekly: true, push: false, feed: false } })
    })

    test('a channel saved offering more than its parent is renamed, cut and moved, refused only what it adds', async () => {
        const special = await chatDirectAndGroupNotificationChannel.read.internalCall({})
        const manualParent = await create('test-rule-email-parent', (await readRoot()).id, emailOnly)
        const channel = await create('test-rule-old', special.id, emailOnly)
        const saved = { email: true, emailWeekly: true, push: false, feed: false }
        await savedBeforeTheRule(channel, saved)

        await expect(update(channel, { name: 'test-rule-old-renamed', availableMethods: saved }))
            .resolves.toMatchObject({ name: 'test-rule-old-renamed' })
        await expect(update(channel, { availableMethods: allButFeed }))
            .resolves.toMatchObject({ availableMethods: allButFeed })
        await expect(update(channel, { parentId: manualParent.id, availableMethods: allButFeed }))
            .rejects.toEqual(refusedNaming('tilbyr ikke ukentlig e-post og push-varsel'))
        await expect(update(channel, { availableMethods: noWeekly }))
            .resolves.toMatchObject({ availableMethods: noWeekly })
        await expect(update(channel, { parentId: manualParent.id, availableMethods: emailOnly }))
            .resolves.toMatchObject({ parentId: manualParent.id, availableMethods: emailOnly })
    })

    test('a parent turning a method off and a channel under it turning it on are checked one after the other', async () => {
        const parent = await create('test-rule-race-parent', (await readRoot()).id, allNotificationMethodsOn)
        const child = await create('test-rule-race-child', parent.id, emailOnly)

        expect(await meanwhile(
            tx => update(parent, { availableMethods: emailOnly }, tx),
            () => update(child, { availableMethods: noWeekly }),
        )).toEqual(refusedNaming('tilbyr ikke push-varsel'))
        await update(parent, { availableMethods: allNotificationMethodsOn })
        expect(await meanwhile(
            tx => update(child, { availableMethods: noWeekly }, tx),
            () => update(parent, { availableMethods: emailOnly }),
        )).toEqual(refusedNaming(`«${child.name}» \\(push-varsel\\)`))
    })

    test('a channel saved offering more than its parent, with a manual child offering the extra, is renamed', async () => {
        const parent = await create('test-rule-email-only', (await readRoot()).id, emailOnly)
        const channel = await create('test-rule-old-middle', parent.id, emailOnly)
        const saved = { email: true, emailWeekly: false, push: true, feed: false }
        await savedBeforeTheRule(channel, saved)
        const child = await create('test-rule-old-child-push', channel.id, {
            email: false, emailWeekly: false, push: true, feed: false,
        })

        await expect(update(channel, { name: 'test-rule-old-middle-renamed', availableMethods: saved }))
            .resolves.toMatchObject({ name: 'test-rule-old-middle-renamed', parentId: parent.id, availableMethods: saved })
        await expect(update(channel, { availableMethods: emailOnly }))
            .rejects.toEqual(refusedNaming(`«${child.name}» \\(push-varsel\\)`))
    })

    test("a special channel and an event's take their methods from config, under no such rule", async () => {
        const special = await chatDirectAndGroupNotificationChannel.read.internalCall({})
        await prisma.notificationMethod.update({ where: { id: special.availableMethodsId }, data: allNotificationMethodsOn })
        const child = await create('test-rule-under-widened', special.id, allNotificationMethodsOn)

        const regenerated = await chatDirectAndGroupNotificationChannel.internal.generateFromConfig.internalCall({})
        expect(regenerated).toMatchObject({ id: special.id, availableMethods: noWeekly })
        expect((await prisma.notificationMethod.findUniqueOrThrow({ where: { id: child.availableMethodsId } })).emailWeekly)
            .toBe(true)

        // The channels are named after the event, which need not exist to make them.
        const created = await eventNotificationOperations.internal.createChannels.internalCall({
            params: { eventId: 999999 },
            data: { name: 'test-rule-event', kind: 'ORDINARY' },
        })
        const [own, info, general] = await Promise.all([
            created.notificationChannelId,
            created.infoNotificationChannelId,
            created.generalNotificationChannelId,
        ].map(id => prisma.notificationChannel.findUniqueOrThrow({ where: { id }, include: { availableMethods: true } })))
        expect(own.availableMethods).toMatchObject(allNotificationMethodsOn)
        expect(info.availableMethods).toMatchObject({ ...noWeekly, feed: true })
        expect(general.availableMethods).toMatchObject(allNotificationMethodsOn)
        await eventNotificationOperations.internal.destroyChannels.internalCall({ params: created })
    })
})

describe('the channels an event owns', () => {
    const HOUR = 60 * 60 * 1000
    let eventId: number
    let userId: number
    const infoSpy = jest.spyOn(eventNotificationOperations.internal.createInfoNotification, 'internalCall')

    const readChannelsOfEvent = async (id: number) => {
        const event = await prisma.event.findUniqueOrThrow({
            where: { id },
            select: {
                notificationChannel: { include: { availableMethods: true } },
                infoNotificationChannel: { include: { availableMethods: true } },
                generalNotificationChannel: { include: { availableMethods: true } },
            },
        })
        return [event.notificationChannel, event.infoNotificationChannel, event.generalNotificationChannel]
    }

    beforeAll(async () => {
        const event = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'Event with channels',
                location: 'Here',
                eventStart: new Date(Date.now() + HOUR),
                eventEnd: new Date(Date.now() + 2 * HOUR),
                canBeViewedBy: 'ALL',
                takesRegistration: true,
                places: 5,
                takesPayment: true,
                price: 100,
                paymentStart: new Date(),
                paymentEnd: new Date(Date.now() + HOUR),
                waitingList: false,
                tagIds: [],
                visibilityAdminRequirements: [{ conditions: [] }],
            },
        })
        eventId = event.id
        const user = await userOperations.create.internalCall({
            data: {
                email: 'channel-registrant@omega.ntnu.no',
                firstname: 'Kanal',
                lastname: 'Testesen',
                username: 'channelregistrant',
                emailVerified: new Date().toISOString(),
            },
        })
        userId = user.id
    })

    afterAll(async () => {
        await prisma.user.delete({ where: { id: userId } })
    })

    afterEach(() => {
        infoSpy.mockClear()
    })

    test('an event is made with its three channels under the EVENT channel', async () => {
        const [own, info, general] = await readChannelsOfEvent(eventId)
        const parent = await eventNotificationChannel.read.internalCall({})

        expect(own).toMatchObject({ purpose: 'EVENT', parentId: parent.id })
        expect(info).toMatchObject({ purpose: 'EVENT_INFO', parentId: own.id })
        expect(general).toMatchObject({ purpose: 'EVENT_GENERAL', parentId: own.id })
        expect(info.availableMethods.emailWeekly).toBe(false)
        expect(general.availableMethods).toMatchObject(parent.availableMethods)
    })

    test('the own channel of an event sits under the channel of its kind, and those under Contactor\'s', async () => {
        const [contactor, presentations, speedInterviews] = await Promise.all([
            contactorNotificationChannel.read.internalCall({}),
            companyPresentationNotificationChannel.read.internalCall({}),
            speedInterviewNotificationChannel.read.internalCall({}),
        ])
        expect(presentations.parentId).toBe(contactor.id)
        expect(speedInterviews.parentId).toBe(contactor.id)

        const ownChannelOf = async (kind: EventKind) => {
            const event = await eventOperations.create.internalCall({
                params: {},
                data: { kind, name: `Kanaltest ${kind}`, visibilityAdminRequirements: [{ conditions: [] }] },
            })
            const [own, info] = await readChannelsOfEvent(event.id)
            expect(info.parentId).toBe(own.id)
            return own
        }
        expect((await ownChannelOf('COMPANY_PRESENTATION')).parentId).toBe(presentations.id)
        expect((await ownChannelOf('SPEED_INTERVIEW')).parentId).toBe(speedInterviews.id)
    })

    test('registering subscribes to the info channel with every method it offers', async () => {
        await eventRegistrationOperations.createAsAdmin.internalCall({ params: { eventId }, data: { userId } })
        const [, info] = await readChannelsOfEvent(eventId)
        const subscription = await prisma.notificationSubscription.findUniqueOrThrow({
            where: { userId_channelId: { userId, channelId: info.id } },
            include: { methods: true },
        })
        expect(subscription.methods).toMatchObject({ email: true, emailWeekly: false, push: true, feed: true })
    })

    test('the manual system reaches none of them', async () => {
        const [, info] = await readChannelsOfEvent(eventId)
        const disallowed = new Smorekopp('DISSALLOWED')

        await expect(manualNotificationChannelOperations.destroy.internalCall({
            params: { id: info.id },
        })).rejects.toThrow(disallowed)
        await expect(manualNotificationChannelOperations.createNotification.internalCall({
            params: { channelId: info.id },
            data: { title: 'Not sent', message: 'This should never be created.' },
        })).rejects.toThrow(disallowed)
    })

    test('the organisers send in the general channel, and in no other channel of the event', async () => {
        const [, info, general] = await readChannelsOfEvent(eventId)
        const data = { title: 'To the registered', message: 'A message.', audience: { registeredForEventId: eventId } }

        await expect(eventNotificationOperations.createNotification.internalCall({
            implementationParams: { eventId },
            params: { channelId: general.id },
            data,
        })).resolves.toEqual({ notification: null })
        await expect(eventNotificationOperations.createNotification.internalCall({
            implementationParams: { eventId },
            params: { channelId: info.id },
            data,
        })).rejects.toThrow(new Smorekopp('DISSALLOWED'))
    })

    test('a payment reminder goes to those holding an unpaid place, in the info channel', async () => {
        await eventNotificationOperations.createPaymentReminder.internalCall({ params: { eventId } })
        const [, info] = await readChannelsOfEvent(eventId)
        expect(infoSpy).toHaveBeenCalledTimes(1)
        expect(infoSpy).toHaveBeenCalledWith(expect.objectContaining({
            params: { channelId: info.id },
            data: expect.objectContaining({ audience: { userIds: [userId] } }),
        }))

        const registration = await prisma.eventRegistration.findFirstOrThrow({ where: { userId } })
        await eventRegistrationOperations.setManuallyPaid.internalCall({
            params: { registrationId: registration.id },
            data: { manuallyPaid: true },
        })
        await expect(eventNotificationOperations.createPaymentReminder.internalCall({
            params: { eventId },
        })).resolves.toEqual({ notification: null })
        expect(infoSpy).toHaveBeenCalledTimes(1)
    })

    test("an event's channels take no rows of their own: the parent's subscribers follow through them", async () => {
        const parent = await eventNotificationChannel.read.internalCall({})
        await notificationSubscriptionOperations.update.internalCall({
            params: { userId, channelId: parent.id },
            data: { email: true, emailWeekly: true, push: false, feed: false },
        })
        const created = await eventNotificationOperations.internal.createChannels.internalCall({
            params: { eventId },
            data: { name: 'test-inherited-subscribers', kind: 'ORDINARY' },
        })
        const ids = [created.notificationChannelId, created.infoNotificationChannelId, created.generalNotificationChannelId]
        expect(await prisma.notificationSubscription.count({ where: { channelId: { in: ids } } })).toBe(0)

        const resolved = await notificationSubscriptionOperations.read.internalCall({ params: { userId, channelIds: ids } })
        const of = (channelId: number) => resolved.find(subscription => subscription.channelId === channelId)
        expect(of(created.infoNotificationChannelId)).toEqual({
            channelId: created.infoNotificationChannelId,
            explicit: false,
            // No event points to the channels made here, so no one has access to them.
            hasAccess: false,
            methods: { email: true, emailWeekly: false, push: false, feed: false },
        })
        expect(of(created.generalNotificationChannelId)).toMatchObject({
            explicit: false,
            methods: { email: true, emailWeekly: true, push: false, feed: false },
        })
        await expect(notificationSubscriptionOperations.read.internalCall({
            params: { userId, channelIds: [created.generalNotificationChannelId] },
        })).resolves.toEqual([of(created.generalNotificationChannelId)])
        await eventNotificationOperations.internal.destroyChannels.internalCall({ params: created })
    })

    test('saving for the channels under one too drops their rows, so they follow it, off included', async () => {
        const [own, info, general] = await readChannelsOfEvent(eventId)
        const resolvedOf = async (channelId: number) => (
            await notificationSubscriptionOperations.read.internalCall({ params: { userId, channelIds: [channelId] } })
        )[0]

        await notificationSubscriptionOperations.update.internalCall({
            params: { userId, channelId: own.id },
            data: { email: true, emailWeekly: true, push: false, feed: false, includeChildren: true },
        })
        expect(await prisma.notificationSubscription.count({
            where: { userId, channelId: { in: [info.id, general.id] } },
        })).toBe(0)
        expect(await resolvedOf(own.id))
            .toMatchObject({ explicit: true, methods: { email: true, emailWeekly: true, push: false, feed: false } })
        expect(await resolvedOf(info.id))
            .toMatchObject({ explicit: false, methods: { email: true, emailWeekly: false, push: false, feed: false } })
        expect(await resolvedOf(general.id))
            .toMatchObject({ explicit: false, methods: { email: true, emailWeekly: true, push: false, feed: false } })

        // Off is a row too, which the channels under it follow whatever is on above it.
        await notificationSubscriptionOperations.update.internalCall({
            params: { userId, channelId: own.id },
            data: { email: false, emailWeekly: false, push: false, feed: false },
        })
        expect(await prisma.notificationSubscription.count({ where: { userId, channelId: own.id } })).toBe(1)
        expect(await resolvedOf(general.id))
            .toMatchObject({ explicit: false, methods: { email: false, emailWeekly: false, push: false, feed: false } })
    })

    test('deleting the event takes its channels with it', async () => {
        const channelIds = (await readChannelsOfEvent(eventId)).map(channel => channel.id)
        await eventOperations.destroy.internalCall({ params: { id: eventId } })
        expect(await prisma.notificationChannel.count({ where: { id: { in: channelIds } } })).toBe(0)
    })
})
