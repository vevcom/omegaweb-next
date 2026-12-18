import { changeEventSetup } from 'tests/eventSetup'
import { prisma } from '@/prisma/client'
import { eventOperations } from '@/services/events/operations'
import { describe, expect, test } from '@jest/globals'

const dayMs = 24 * 60 * 60 * 1000

/** Payment is the variant's: the one the event was created with. */
const variantOf = (eventId: number) => prisma.eventVariant.findFirstOrThrow({ where: { eventId } })

function eventData(payment: { takesPayment?: boolean, price?: number }) {
    return {
        name: 'Test takes payment',
        location: 'Lophtet',
        eventStart: new Date(Date.now() + dayMs),
        eventEnd: new Date(Date.now() + 2 * dayMs),
        canBeViewedBy: 'ALL' as const,
        takesRegistration: true,
        places: 10,
        waitingList: false,
        paymentStart: new Date(Date.now() - dayMs),
        paymentEnd: new Date(Date.now() + dayMs),
        tagIds: [],
        visibilityAdminRequirements: [{ conditions: [] }],
        ...payment,
    }
}

describe('variants taking payment', () => {
    test('a variant that takes no payment keeps no price', async () => {
        const event = await eventOperations.create({ params: {}, data: eventData({ price: 100 }), bypassAuth: true })

        await expect(variantOf(event.id)).resolves.toMatchObject({
            takesPayment: false, price: null, paymentStart: null, paymentEnd: null,
        })
    })

    test('a variant that takes payment must have a price', async () => {
        await expect(eventOperations.create({
            params: {},
            data: eventData({ takesPayment: true }),
            bypassAuth: true,
        })).rejects.toThrow()

        const event = await eventOperations.create({ params: {}, data: eventData({}), bypassAuth: true })
        const variant = await variantOf(event.id)
        await expect(changeEventSetup(event.id, ([draft]) => {
            draft.takesPayment = true
        })).rejects.toThrow()
        await expect(variantOf(event.id)).resolves.toMatchObject({ id: variant.id, takesPayment: false })
    })

    test('payment is turned on with its price, and turning it off clears the price and the period', async () => {
        const event = await eventOperations.create({ params: {}, data: eventData({}), bypassAuth: true })

        // In kroner, as the form holds it.
        await changeEventSetup(event.id, ([draft]) => {
            draft.takesPayment = true
            draft.price = 100
            draft.paymentStart = new Date(Date.now() - dayMs)
            draft.paymentEnd = new Date(Date.now() + dayMs)
        })
        await expect(variantOf(event.id)).resolves.toMatchObject({ takesPayment: true, price: 10000 })

        await changeEventSetup(event.id, ([draft]) => {
            draft.takesPayment = false
        })

        await expect(variantOf(event.id)).resolves.toMatchObject({
            takesPayment: false, price: null, paymentStart: null, paymentEnd: null,
        })
    })
})

describe('the channels of an event', () => {
    test('are renamed with it', async () => {
        const event = await eventOperations.create({ params: {}, data: eventData({}), bypassAuth: true })
        await eventOperations.saveSetup({ params: { id: event.id }, data: { name: 'Renamed event' }, bypassAuth: true })

        const channelIds = [event.notificationChannelId, event.infoNotificationChannelId, event.generalNotificationChannelId]
        const channels = await prisma.notificationChannel.findMany({
            where: { id: { in: channelIds } },
            select: { name: true },
            orderBy: { id: 'asc' },
        })
        expect(channels.map(channel => channel.name)).toEqual([
            `Renamed event (#${event.id})`,
            `Renamed event (#${event.id}): viktig informasjon`,
            `Renamed event (#${event.id}): annen informasjon`,
        ])
    })
})
