import { recordSentMail } from 'tests/utils'
import { queriesWaitForALock, settled, whileLocked } from 'tests/eventLock'
import { setQuotaPlaces } from 'tests/eventSetup'
import { prisma } from '@/prisma/client'
import { eventNotificationOperations } from '@/services/events/notifications/operations'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { eventRegistrationQueueOrder } from '@/services/events/registration/queue'
import { requeueNextUnpaidRegistration } from '@/services/events/registration/requeueUnpaid'
import { eventSeatingOperations } from '@/services/events/seating/operations'
import { userOperations } from '@/services/users/operations'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'

const dayMs = 24 * 60 * 60 * 1000
const guestEmail = 'guest@example.com'

describe('waiting list promotion on more places', () => {
    const userIds: number[] = []
    const notifySpy = jest.spyOn(eventNotificationOperations.internal.createInfoNotification, 'internalCall')
    let sentMail: ReturnType<typeof recordSentMail>

    beforeAll(async () => {
        const users = await Promise.all(['first', 'second', 'third'].map(name => userOperations.create.internalCall({
            data: {
                email: `test-waitinglist-${name}@example.com`,
                firstname: 'Test',
                lastname: 'User',
                username: `test-waitinglist-${name}`,
            },
        })))
        userIds.push(...users.map(user => user.id))
    })

    beforeEach(() => {
        notifySpy.mockReset()
        notifySpy.mockResolvedValue({ notification: null })
        sentMail = recordSentMail()
    })

    /**
     * An event with one place, taken by the first user, and a waiting list of the second user, a
     * guest and the third user - in that order.
     */
    async function createEventWithWaitingList() {
        const event = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'Test waiting list',
                location: 'Lophtet',
                eventStart: new Date(Date.now() + dayMs),
                eventEnd: new Date(Date.now() + 2 * dayMs),
                canBeViewedBy: 'ALL',
                takesRegistration: true,
                places: 1,
                waitingList: true,
                tagIds: [],
                visibilityAdminRequirements: [{ conditions: [] }],
            },
        })

        const quota = await prisma.eventQuota.findFirstOrThrow({ where: { variant: { eventId: event.id } } })

        // Created one by one, since the order of the waiting list is the order of creation.
        await prisma.eventRegistration.create({ data: { state: 'IN_QUOTA', quotaId: quota.id, userId: userIds[0] } })
        await prisma.eventRegistration.create({
            data: { state: 'WAITING_LIST', waitingListVariantId: quota.variantId, userId: userIds[1] },
        })
        await prisma.eventRegistration.create({
            data: {
                state: 'WAITING_LIST',
                waitingListVariant: { connect: { id: quota.variantId } },
                contact: { create: { name: 'Test Guest', email: guestEmail } },
            },
        })
        await prisma.eventRegistration.create({
            data: { state: 'WAITING_LIST', waitingListVariantId: quota.variantId, userId: userIds[2] },
        })

        notifySpy.mockClear()
        return { event, quota }
    }

    test('tells the ones promoted, and only them', async () => {
        const { quota } = await createEventWithWaitingList()

        await setQuotaPlaces(quota.id, 3)

        expect(notifySpy).toHaveBeenCalledTimes(1)
        expect(notifySpy).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ audience: { userIds: [userIds[1]] } }),
        }))
        expect(sentMail).toHaveBeenCalledTimes(1)
        expect(sentMail).toHaveBeenCalledWith(expect.objectContaining({ to: guestEmail }))
    })

    test('still saves the places and tells the others when a guest mail cannot be sent', async () => {
        const { quota } = await createEventWithWaitingList()
        sentMail.mockRejectedValueOnce(new Error('Mail server down'))

        await setQuotaPlaces(quota.id, 3)

        await expect(prisma.eventQuota.findUniqueOrThrow({ where: { id: quota.id } }))
            .resolves.toMatchObject({ places: 3 })
        expect(notifySpy).toHaveBeenCalledTimes(1)
        expect(sentMail).toHaveBeenCalledTimes(1)
    })

    test('tells no one when the places do not grow', async () => {
        const { event, quota } = await createEventWithWaitingList()

        await eventOperations.saveSetup.internalCall({
            params: { id: event.id },
            data: { name: 'Test waiting list renamed' },
        })
        await setQuotaPlaces(quota.id, 0)

        expect(notifySpy).not.toHaveBeenCalled()
        expect(sentMail).not.toHaveBeenCalled()
    })
})

describe('moving registrations in the queue', () => {
    const userIds: number[] = []
    const notifySpy = jest.spyOn(eventNotificationOperations.internal.createInfoNotification, 'internalCall')

    beforeAll(async () => {
        const users = await Promise.all(['a', 'b', 'c'].map(name => userOperations.create.internalCall({
            data: {
                email: `test-queuemove-${name}@example.com`,
                firstname: 'Test',
                lastname: 'User',
                username: `test-queuemove-${name}`,
            },
        })))
        userIds.push(...users.map(user => user.id))
    })

    beforeEach(() => {
        notifySpy.mockReset()
        notifySpy.mockResolvedValue({ notification: null })
    })

    /**
     * An event with `places` places, taken by the first users, and the rest of them on the waiting
     * list in order, all queued at the same time when `sameTime`.
     */
    async function createEventWithQueue({ sameTime = false, places = 0 } = {}) {
        const event = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'Test queue moving',
                location: 'Lophtet',
                eventStart: new Date(Date.now() + dayMs),
                eventEnd: new Date(Date.now() + 2 * dayMs),
                canBeViewedBy: 'ALL',
                takesRegistration: true,
                places,
                waitingList: true,
                tagIds: [],
                visibilityAdminRequirements: [{ conditions: [] }],
            },
        })
        const quota = await prisma.eventQuota.findFirstOrThrow({ where: { variant: { eventId: event.id } } })
        const queuedAt = new Date('2026-01-01T12:00:00Z')
        const registrations = []
        for (let index = 0; index < userIds.length; index++) {
            registrations.push(await prisma.eventRegistration.create({
                data: {
                    ...(index < places
                        ? { state: 'IN_QUOTA', quotaId: quota.id }
                        : { state: 'WAITING_LIST', waitingListVariantId: quota.variantId }),
                    userId: userIds[index],
                    queuedAt: sameTime ? queuedAt : new Date(queuedAt.getTime() + index * 1000),
                },
            }))
        }
        return { event, quota, registrations }
    }

    /** An event whose one place is held by the first user, whose time to pay for it has run out. */
    async function createEventWithUnpaid() {
        const { event, registrations: [seated] } = await createEventWithQueue({ places: 1 })
        await prisma.eventRegistration.update({
            where: { id: seated.id },
            data: { createdAt: new Date(Date.now() - 2 * dayMs) },
        })
        await prisma.event.update({ where: { id: event.id }, data: { published: true } })
        await prisma.eventVariant.updateMany({
            where: { eventId: event.id },
            data: {
                takesPayment: true,
                price: 10000,
                paymentStart: new Date(Date.now() - 2 * dayMs),
                paymentEnd: new Date(Date.now() - dayMs),
                requeueUnpaidRegistrations: true,
            },
        })
        return event
    }

    async function queuedUserIds(eventId: number) {
        const registrations = await prisma.eventRegistration.findMany({
            where: { waitingListVariant: { eventId } },
            orderBy: eventRegistrationQueueOrder,
            select: { userId: true },
        })
        return registrations.map(registration => registration.userId)
    }

    test('a registration with a place is not in the queue, and stays where it is', async () => {
        const { event, registrations } = await createEventWithQueue({ places: 1 })

        await expect(eventRegistrationOperations.move.internalCall({
            params: { registrationId: registrations[0].id, direction: 'DOWN' },
        })).rejects.toThrow()

        expect(await queuedUserIds(event.id)).toEqual([userIds[1], userIds[2]])
        expect(notifySpy).not.toHaveBeenCalled()
    })

    test('moving within the waiting list tells no one', async () => {
        const { event, registrations } = await createEventWithQueue()

        await eventRegistrationOperations.move.internalCall({
            params: { registrationId: registrations[1].id, direction: 'DOWN' },
        })

        expect(await queuedUserIds(event.id)).toEqual([userIds[0], userIds[2], userIds[1]])
        expect(notifySpy).not.toHaveBeenCalled()
    })

    test('moves one step when the queue times are equal', async () => {
        const { event, registrations } = await createEventWithQueue({ sameTime: true })

        await eventRegistrationOperations.move.internalCall({
            params: { registrationId: registrations[2].id, direction: 'UP' },
        })
        expect(await queuedUserIds(event.id)).toEqual([userIds[0], userIds[2], userIds[1]])

        await eventRegistrationOperations.move.internalCall({
            params: { registrationId: registrations[0].id, direction: 'DOWN' },
        })
        expect(await queuedUserIds(event.id)).toEqual([userIds[2], userIds[0], userIds[1]])
    })

    test('an administrator and the requeueing wait their turn behind the sign-ups for over five seconds', async () => {
        const { event, quota, registrations } = await createEventWithQueue({ places: 1 })
        const { event: deleted } = await createEventWithQueue()
        const unpaid = await createEventWithUnpaid()
        const sentMail = recordSentMail()

        const queueUp = async () => {
            const started = [
                settled(eventRegistrationOperations.createGuest.internalCall({
                    params: { eventId: event.id },
                    data: { name: 'Gjest', note: '' },
                })),
                settled(eventRegistrationOperations.move.internalCall({
                    params: { registrationId: registrations[2].id, direction: 'UP' },
                })),
                settled(eventRegistrationOperations.moveToQuota.internalCall({
                    params: { registrationId: registrations[0].id },
                    data: { quotaId: quota.id },
                })),
                settled(eventSeatingOperations.savePlan.internalCall({
                    params: { id: event.id },
                    data: { plan: { seats: [2], placements: [] }, version: 0 },
                })),
                settled(eventOperations.destroy.internalCall({ params: { id: deleted.id } })),
                settled(requeueNextUnpaidRegistration()),
            ]
            await queriesWaitForALock(started.length)
            // Longer than a transaction may take by default.
            await new Promise(resolve => setTimeout(resolve, 5500))
            return { waiting: started }
        }
        const { waiting } = await whileLocked(event.id, () => (
            whileLocked(deleted.id, () => whileLocked(unpaid.id, queueUp))
        ))

        expect((await Promise.all(waiting)).map(({ ok }) => ok)).toEqual([true, true, true, true, true, true])
        expect(await queuedUserIds(unpaid.id)).toEqual([userIds[2], userIds[0]])
        expect(sentMail).toHaveBeenCalledTimes(1)
        expect(await prisma.event.count({ where: { id: deleted.id } })).toBe(0)
        expect((await queuedUserIds(event.id)).slice(0, 2)).toEqual([userIds[2], userIds[1]])
    }, 30_000)

    test('an unpaid registration keeps its place when the event starts while the requeueing waits', async () => {
        const event = await createEventWithUnpaid()
        const sentMail = recordSentMail()

        const { requeueing } = await whileLocked(event.id, async () => {
            const started = requeueNextUnpaidRegistration()
            await queriesWaitForALock(1)
            await prisma.event.update({ where: { id: event.id }, data: { eventStart: new Date() } })
            return { requeueing: started }
        })

        expect(await requeueing).toBe(false)
        expect(await queuedUserIds(event.id)).toEqual([userIds[1], userIds[2]])
        expect(sentMail).not.toHaveBeenCalled()
    })

    test('cannot move past the ends of the queue', async () => {
        const { registrations } = await createEventWithQueue()

        await expect(eventRegistrationOperations.move.internalCall({
            params: { registrationId: registrations[0].id, direction: 'UP' },
        })).rejects.toThrow()
        await expect(eventRegistrationOperations.move.internalCall({
            params: { registrationId: registrations[2].id, direction: 'DOWN' },
        })).rejects.toThrow()
    })

    test('a registration cannot be marked paid when the event takes no payment', async () => {
        const { registrations } = await createEventWithQueue()

        await expect(eventRegistrationOperations.setManuallyPaid.internalCall({
            params: { registrationId: registrations[0].id }, data: { manuallyPaid: true },
        })).rejects.toThrow()
    })

    test('a manually paid registration is marked and unmarked', async () => {
        const { event, registrations } = await createEventWithQueue()
        await prisma.eventVariant.updateMany({ where: { eventId: event.id }, data: { takesPayment: true } })
        const registrationId = registrations[0].id

        await eventRegistrationOperations.setManuallyPaid.internalCall({
            params: { registrationId }, data: { manuallyPaid: true },
        })
        await expect(prisma.eventRegistration.findUniqueOrThrow({ where: { id: registrationId } }))
            .resolves.toMatchObject({ manuallyPaid: true })

        await eventRegistrationOperations.setManuallyPaid.internalCall({
            params: { registrationId }, data: { manuallyPaid: false },
        })
        await expect(prisma.eventRegistration.findUniqueOrThrow({ where: { id: registrationId } }))
            .resolves.toMatchObject({ manuallyPaid: false })
    })
})
