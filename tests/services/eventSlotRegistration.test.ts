import { activeMembersOf, recordSentMail, testSession } from 'tests/utils'
import { changeEventSetup } from 'tests/eventSetup'
import { queriesWaitForALock, settled, whileLocked } from 'tests/eventLock'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { eventNotificationOperations } from '@/services/events/notifications/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { requeueNextUnpaidRegistration } from '@/services/events/registration/requeueUnpaid'
import { displaySlot } from '@/services/events/slots/display'
import { eventSlotOperations } from '@/services/events/slots/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { userOperations } from '@/services/users/operations'
import { afterAll, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { VisibilityRequirement } from '@/services/visibility/types'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const time = {
    eventStart: new Date(Math.floor(Date.now() / HOUR) * HOUR + 48 * HOUR),
    eventEnd: new Date(Math.floor(Date.now() / HOUR) * HOUR + 51 * HOUR),
}
const period = {
    registrationStart: new Date(Date.now() - HOUR),
    registrationEnd: new Date(Date.now() + 24 * HOUR),
    takesPayment: false,
}
const open: VisibilityRequirement[] = []

const refusedWith = (message: string) => ({ errors: [expect.objectContaining({ message })] })

const notifySpy = jest.spyOn(eventNotificationOperations.internal.createInfoNotification, 'internalCall')
let userIds: number[]
let order: number
let sentMail: ReturnType<typeof recordSentMail>

beforeAll(async () => {
    const users = await Promise.all(Array.from({ length: 6 }, (_, index) => userOperations.create.internalCall({
        data: {
            email: `slot-registration-${index}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: `Testesen ${index}`,
            username: `slot-registration-${index}`,
            emailVerified: new Date().toISOString(),
        },
    })))
    userIds = users.map(user => user.id)
    order = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
})

beforeEach(() => {
    notifySpy.mockReset()
    notifySpy.mockResolvedValue({ notification: null })
    sentMail = recordSentMail()
})

afterAll(() => notifySpy.mockRestore())

/** A group whose active members are the users given, and the requirement of being one. */
async function groupOf(shortName: string, members: number[]): Promise<VisibilityRequirement[]> {
    const group = await prisma.group.create({
        data: { groupType: 'MANUAL_GROUP', order, manualGroup: { create: { name: shortName, shortName } } },
    })
    await prisma.membership.createMany({
        data: members.map(userId => ({ userId, groupId: group.id, admin: false, active: true, order })),
    })
    return [{ conditions: [activeMembersOf(group.id)] }]
}

/**
 * An event with one slotted variant of as many slots as its quotas have places, ten minutes each
 * and five apart.
 */
async function createSlottedEvent(
    name: string,
    quotas: { places: number, visibilityRequirements: VisibilityRequirement[] }[] = [
        { places: 2, visibilityRequirements: open },
    ],
    { waitingList = true, bindingRegistration = false } = {},
) {
    const slotCount = quotas.reduce((sum, quota) => sum + quota.places, 0)
    const event = await eventOperations.create.internalCall({
        params: {},
        data: { kind: 'ORDINARY', name, location: 'Lophtet', ...time, visibilityAdminRequirements: [{ conditions: [] }] },
    })
    await eventOperations.saveSetup.internalCall({
        params: { id: event.id },
        data: {
            waitingList,
            bindingRegistration,
            variants: [{
                name: 'Påmelding',
                registrationType: 'SLOTTED',
                ...period,
                slotsStart: time.eventStart,
                slotMinutes: 10,
                breakMinutes: 5,
                totalMinutes: 15 * slotCount - 5,
                quotas: quotas.map((quota, index) => ({ name: `Kvote ${index}`, ...quota })),
            }],
        },
    })
    const variant = await prisma.eventVariant.findFirstOrThrow({
        where: { eventId: event.id },
        include: { quotas: { orderBy: { order: 'asc' } }, slots: { orderBy: { start: 'asc' } } },
    })
    return { eventId: event.id, variant, quotas: variant.quotas, slots: variant.slots }
}

const register = (eventId: number, userId: number, slotId?: number) => eventRegistrationOperations.create.internalCall({
    params: { eventId, userId, slotId },
})

const registerAsAdmin = (eventId: number, userId: number, slotId?: number) => (
    eventRegistrationOperations.createAsAdmin.internalCall({ params: { eventId }, data: { userId, slotId } })
)

const removeAsAdmin = (registrationId: number) => eventRegistrationOperations.destroyAsAdmin.internalCall({
    params: { registrationId },
})

const moveToSlot = (registrationId: number, slotId: number) => eventRegistrationOperations.moveToSlot.internalCall({
    params: { registrationId },
    data: { slotId },
})

/** Runs after the given milliseconds, so that of two calls at once either may come first. */
const after = async <Result>(milliseconds: number, run: () => Promise<Result>) => {
    await new Promise(resolve => setTimeout(resolve, milliseconds))
    return await run()
}

const registrationOf = (userId: number, variantId: number) => prisma.eventRegistration.findFirstOrThrow({
    where: { userId, OR: [{ quota: { variantId } }, { waitingListVariantId: variantId }] },
})

const holderOf = async (slotId: number) => (
    await prisma.eventRegistration.findUnique({ where: { slotId }, select: { userId: true } })
)?.userId ?? null

describe('registering on a slotted variant', () => {
    test('of two who pick the same slot at once, gives it to one and tells the other it is taken', async () => {
        const { eventId, variant, slots } = await createSlottedEvent('Samtidig valg', [
            { places: 8, visibilityRequirements: open },
        ])
        const [first, second] = userIds
        const inVariant = { OR: [{ quota: { variantId: variant.id } }, { waitingListVariantId: variant.id }] }

        for (let round = 0; round < 24; round++) {
            const slot = slots[round % slots.length]
            const picks = await Promise.allSettled([register(eventId, first, slot.id), register(eventId, second, slot.id)])

            const fulfilled = picks.filter(pick => pick.status === 'fulfilled')
            const rejected = picks.filter(pick => pick.status === 'rejected')
            expect(fulfilled).toHaveLength(1)
            expect(rejected).toHaveLength(1)
            expect(rejected[0].reason).toMatchObject(refusedWith('Tidsluken er tatt. Velg en annen.'))

            const winners = await prisma.eventRegistration.findMany({ where: inVariant })
            expect(winners).toEqual([expect.objectContaining({ slotId: slot.id, state: 'IN_QUOTA' })])
            await removeAsAdmin(winners[0].id)
        }
    }, 30_000)

    test('when full puts the next on the waiting list without a slot, and refuses a taken one', async () => {
        const { eventId, variant, slots } = await createSlottedEvent('Fullt')
        const [first, second, third] = userIds

        await register(eventId, first, slots[0].id)
        await expect(register(eventId, second))
            .rejects.toMatchObject(refusedWith('Det er ledige tidsluker. Velg en av dem.'))
        await register(eventId, second, slots[1].id)
        await expect(register(eventId, third, slots[0].id))
            .rejects.toMatchObject(refusedWith('Tidsluken er tatt. Velg en annen.'))

        expect(await register(eventId, third)).toMatchObject({ state: 'WAITING_LIST', slotId: null })
        expect(await registrationOf(first, variant.id)).toMatchObject({ state: 'IN_QUOTA', slotId: slots[0].id })
        expect(await registrationOf(second, variant.id)).toMatchObject({ state: 'IN_QUOTA', slotId: slots[1].id })
    })

    test('refuses a slot to one whom no quota with a free place lets in', async () => {
        const members = await groupOf('slotmembers', [userIds[0]])
        const { eventId, slots } = await createSlottedEvent('Bare for noen', [
            { places: 1, visibilityRequirements: members },
            { places: 1, visibilityRequirements: open },
        ])

        await register(eventId, userIds[1], slots[1].id)

        await expect(register(eventId, userIds[2], slots[0].id)).rejects.toMatchObject(refusedWith(
            'Ingen av kvotene med ledig plass er åpne for deg, så du kan bare stå på venteliste.'
        ))
        expect(await register(eventId, userIds[2])).toMatchObject({ state: 'WAITING_LIST', slotId: null })
    })

    test('is full without a waiting list once every slot is held', async () => {
        const { eventId, slots } = await createSlottedEvent('Uten venteliste', undefined, { waitingList: false })
        await register(eventId, userIds[0], slots[0].id)
        await register(eventId, userIds[1], slots[1].id)

        await expect(register(eventId, userIds[2])).rejects.toMatchObject(refusedWith('Arrangementet er fullt.'))
    })

    test('refuses a slot of another variant, and a slot on a list variant', async () => {
        const { eventId } = await createSlottedEvent('Egen variant')
        const other = await createSlottedEvent('Annen variant')
        const list = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'Liste',
                location: 'Lophtet',
                ...time,
                takesRegistration: true,
                places: 2,
                visibilityAdminRequirements: [{ conditions: [] }],
            },
        })

        await expect(register(eventId, userIds[0], other.slots[0].id))
            .rejects.toMatchObject(refusedWith('Tidsluken hører ikke til varianten.'))
        await expect(register(list.id, userIds[0], other.slots[0].id))
            .rejects.toMatchObject(refusedWith('Varianten har ikke tidsluker.'))
    })

    test('gives an administrator and a guest the slot picked for them', async () => {
        const { eventId, variant, slots } = await createSlottedEvent('Administrator og gjest', [
            { places: 3, visibilityRequirements: open },
        ])

        await expect(registerAsAdmin(eventId, userIds[0])).rejects.toMatchObject(
            refusedWith('Det er ledige tidsluker. Velg en av dem.')
        )
        expect(await registerAsAdmin(eventId, userIds[0], slots[2].id)).toMatchObject({
            state: 'IN_QUOTA',
            slotId: slots[2].id,
        })
        expect(await eventRegistrationOperations.createGuest.internalCall({
            params: { eventId },
            data: { name: 'Gjest', note: '', slotId: slots[0].id },
        })).toMatchObject({ state: 'IN_QUOTA', slotId: slots[0].id })
        await expect(eventRegistrationOperations.createGuest.internalCall({
            params: { eventId },
            data: { name: 'Gjest to', note: '', slotId: slots[0].id },
        })).rejects.toMatchObject(refusedWith('Tidsluken er tatt. Velg en annen.'))
        expect(await registrationOf(userIds[0], variant.id)).toMatchObject({ slotId: slots[2].id })
    })

    test('reads which slots are free', async () => {
        const { eventId, variant, slots } = await createSlottedEvent('Ledige')
        await register(eventId, userIds[0], slots[1].id)

        expect(await eventSlotOperations.readOfVariant.internalCall({ params: { variantId: variant.id } })).toEqual([
            { id: slots[0].id, start: slots[0].start, end: slots[0].end, free: true },
            { id: slots[1].id, start: slots[1].start, end: slots[1].end, free: false },
        ])
    })
})

describe('leaving a slotted variant', () => {
    test('frees the slot, which the first who waits and qualifies gets and is told of', async () => {
        const members = await groupOf('slotfirst', [userIds[0], userIds[3]])
        const others = await groupOf('slotothers', [userIds[1]])
        const { eventId, variant, quotas, slots } = await createSlottedEvent('Ledig tidsluke', [
            { places: 1, visibilityRequirements: members },
            { places: 2, visibilityRequirements: others },
        ])
        await registerAsAdmin(eventId, userIds[0], slots[2].id)
        await registerAsAdmin(eventId, userIds[1], slots[0].id)
        // Waiting in this order: one who passes no quota, then a member.
        for (const userId of [userIds[2], userIds[3]]) {
            await prisma.eventRegistration.create({
                data: { state: 'WAITING_LIST', waitingListVariantId: variant.id, userId },
            })
        }

        await removeAsAdmin((await registrationOf(userIds[0], variant.id)).id)

        expect(await registrationOf(userIds[3], variant.id)).toMatchObject({
            state: 'IN_QUOTA',
            quotaId: quotas[0].id,
            slotId: slots[2].id,
        })
        expect(await registrationOf(userIds[2], variant.id)).toMatchObject({ state: 'WAITING_LIST', slotId: null })
        expect(await holderOf(slots[1].id)).toBeNull()
        expect(notifySpy).toHaveBeenCalledTimes(1)
        expect(notifySpy).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({
                audience: { userIds: [userIds[3]] },
                message: expect.stringContaining(`Du har fått tidsluken ${displaySlot(slots[2])}.`),
            }),
        }))
    })

    test('unpaid in time sends its slot on to the first who waits, before an earlier free one', async () => {
        const members = await groupOf('slotunpaid', [userIds[3]])
        const { eventId, variant, slots } = await createSlottedEvent('Ubetalt', [
            { places: 2, visibilityRequirements: open },
            { places: 1, visibilityRequirements: members },
        ])
        const unpaid = await register(eventId, userIds[0], slots[2].id)
        const paid = await register(eventId, userIds[1], slots[1].id)
        await register(eventId, userIds[2])
        await prisma.eventRegistration.update({
            where: { id: unpaid.id },
            data: { createdAt: new Date(Date.now() - 3 * HOUR) },
        })
        await prisma.eventRegistration.update({ where: { id: paid.id }, data: { manuallyPaid: true } })
        await prisma.eventVariant.update({
            where: { id: variant.id },
            data: {
                takesPayment: true,
                price: 10000,
                paymentStart: new Date(Date.now() - 48 * HOUR),
                paymentEnd: new Date(Date.now() - HOUR),
                requeueUnpaidRegistrations: true,
            },
        })
        await prisma.event.update({ where: { id: eventId }, data: { published: true } })

        expect(await requeueNextUnpaidRegistration()).toBe(true)

        expect(await registrationOf(userIds[0], variant.id)).toMatchObject({ state: 'WAITING_LIST', slotId: null })
        expect(await registrationOf(userIds[2], variant.id)).toMatchObject({ state: 'IN_QUOTA', slotId: slots[2].id })
        expect(await holderOf(slots[0].id)).toBeNull()
        expect(notifySpy).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({
                audience: { userIds: [userIds[2]] },
                message: expect.stringContaining(`Du har fått tidsluken ${displaySlot(slots[2])}.`),
            }),
        }))
    })

    test('tells a guest who gets the freed slot of it by mail', async () => {
        const { eventId, variant, slots } = await createSlottedEvent('Gjest rykker opp', [
            { places: 1, visibilityRequirements: open },
        ])
        const seated = await register(eventId, userIds[0], slots[0].id)
        await prisma.eventRegistration.create({
            data: {
                state: 'WAITING_LIST',
                waitingListVariant: { connect: { id: variant.id } },
                contact: { create: { name: 'Gjest', email: 'slot-guest@example.com' } },
            },
        })

        await removeAsAdmin(seated.id)

        expect(sentMail).toHaveBeenCalledWith(expect.objectContaining({
            to: 'slot-guest@example.com',
            html: expect.stringContaining(`Du har fått tidsluken ${displaySlot(slots[0])}.`),
        }))
    })

    test('follows a binding registration, which only an administrator takes back', async () => {
        const { eventId, slots } = await createSlottedEvent('Bindende', undefined, { bindingRegistration: true })
        const registration = await register(eventId, userIds[0], slots[0].id)

        await expect(eventRegistrationOperations.destroy.internalCall({ params: { registrationId: registration.id } }))
            .rejects.toMatchObject(refusedWith('Påmeldingen er bindende. Ta kontakt med arrangørene om du ikke kan komme.'))
        expect(await holderOf(slots[0].id)).toBe(userIds[0])

        await removeAsAdmin(registration.id)
        expect(await holderOf(slots[0].id)).toBeNull()
        expect(await register(eventId, userIds[1], slots[0].id)).toMatchObject({ slotId: slots[0].id })
    })

    test('lets one leave the waiting list of a binding event, until they have been given a slot', async () => {
        const { eventId, variant, slots } = await createSlottedEvent('Bindende venteliste', [
            { places: 1, visibilityRequirements: open },
        ], { bindingRegistration: true })
        const leave = (registrationId: number) => eventRegistrationOperations.destroy.internalCall({
            params: { registrationId },
        })
        const seated = await register(eventId, userIds[0], slots[0].id)
        const left = await register(eventId, userIds[1])
        await leave(left.id)
        expect(await prisma.eventRegistration.findUnique({ where: { id: left.id } })).toBeNull()

        const waiting = await register(eventId, userIds[2])
        const { removing, leaving } = await whileLocked(eventId, async () => {
            const removal = settled(removeAsAdmin(seated.id))
            await queriesWaitForALock(1)
            const leaveAttempt = settled(leave(waiting.id))
            await queriesWaitForALock(2)
            return { removing: removal, leaving: leaveAttempt }
        })

        expect((await removing).ok).toBe(true)
        expect(await leaving).toMatchObject({ ok: false, error: refusedWith(
            'Påmeldingen er bindende. Ta kontakt med arrangørene om du ikke kan komme.'
        ) })
        expect(await registrationOf(userIds[2], variant.id)).toMatchObject({ state: 'IN_QUOTA', slotId: slots[0].id })
    })
})

describe('a change of places on a slotted variant', () => {
    test('takes the slot of one sent back to the waiting list, and gives it to the one seated in their place', async () => {
        const members = await groupOf('slotmoved', [userIds[1], userIds[2]])
        const { eventId, variant, slots } = await createSlottedEvent('Flytter plasser', [
            { places: 1, visibilityRequirements: open },
            { places: 1, visibilityRequirements: members },
        ])
        await register(eventId, userIds[0], slots[0].id)
        await registerAsAdmin(eventId, userIds[1], slots[1].id)
        await prisma.eventRegistration.create({
            data: { state: 'WAITING_LIST', waitingListVariantId: variant.id, userId: userIds[2] },
        })

        await changeEventSetup(eventId, variants => {
            variants[0].quotas[0].places = 0
            variants[0].quotas[1].places = 2
        })

        expect(await registrationOf(userIds[0], variant.id)).toMatchObject({ state: 'WAITING_LIST', slotId: null })
        expect(await registrationOf(userIds[2], variant.id)).toMatchObject({ state: 'IN_QUOTA', slotId: slots[0].id })
        expect(await holderOf(slots[1].id)).toBe(userIds[1])
    })

    test('gives one an administrator moves off the waiting list a free slot', async () => {
        const members = await groupOf('slotmovedin', [userIds[0]])
        const { eventId, variant, quotas, slots } = await createSlottedEvent('Flyttes inn', [
            { places: 1, visibilityRequirements: members },
            { places: 2, visibilityRequirements: open },
        ])
        await register(eventId, userIds[1], slots[0].id)
        await register(eventId, userIds[2], slots[2].id)
        const waiting = await register(eventId, userIds[3])

        await eventRegistrationOperations.moveToQuota.internalCall({
            params: { registrationId: waiting.id },
            data: { quotaId: quotas[0].id },
        })

        expect(await registrationOf(userIds[3], variant.id)).toMatchObject({
            state: 'IN_QUOTA',
            quotaId: quotas[0].id,
            slotId: slots[1].id,
        })
    })
})

describe('switching slot', () => {
    test('takes a free slot and frees the one left, tells no one, and refuses a taken one', async () => {
        const { eventId, variant, slots } = await createSlottedEvent('Bytter', [{ places: 3, visibilityRequirements: open }])
        const registration = await register(eventId, userIds[0], slots[0].id)
        await register(eventId, userIds[1], slots[1].id)

        await moveToSlot(registration.id, slots[2].id)
        expect(await holderOf(slots[2].id)).toBe(userIds[0])
        expect(await holderOf(slots[0].id)).toBeNull()
        expect(notifySpy).not.toHaveBeenCalled()

        await expect(moveToSlot(registration.id, slots[1].id))
            .rejects.toMatchObject(refusedWith('Tidsluken er tatt. Velg en annen.'))
        expect(await registrationOf(userIds[0], variant.id)).toMatchObject({ state: 'IN_QUOTA', slotId: slots[2].id })
        expect(await register(eventId, userIds[2], slots[0].id)).toMatchObject({ slotId: slots[0].id })
    })

    test('is refused once registration has closed, and to one who waits', async () => {
        const { eventId, variant, slots } = await createSlottedEvent('Stengt', [{ places: 1, visibilityRequirements: open }])
        const registration = await register(eventId, userIds[0], slots[0].id)
        const waiting = await register(eventId, userIds[1])

        await expect(moveToSlot(waiting.id, slots[0].id))
            .rejects.toMatchObject(refusedWith('Påmeldingen har ingen tidsluke å bytte.'))

        await removeAsAdmin(registration.id)
        const promoted = await registrationOf(userIds[1], variant.id)
        expect(promoted).toMatchObject({ state: 'IN_QUOTA', slotId: slots[0].id })

        await prisma.eventVariant.update({
            where: { id: variant.id },
            data: { registrationEnd: new Date(Date.now() - MINUTE) },
        })
        await expect(moveToSlot(promoted.id, slots[0].id))
            .rejects.toMatchObject(refusedWith('Tidsluken kan bare byttes mens påmeldingen er åpen.'))
    })

    test('is for the user alone, and refused for a guest with words of its own', async () => {
        const { eventId, slots } = await createSlottedEvent('Bare sin egen', [{ places: 3, visibilityRequirements: open }])
        const own = await register(eventId, userIds[0], slots[0].id)
        const guest = await eventRegistrationOperations.createGuest.internalCall({
            params: { eventId },
            data: { name: 'Gjest', note: '', slotId: slots[1].id },
        })
        const sessionOf = async (userId: number) => testSession({
            user: await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: userPrivateSelection }),
            permissions: ['EVENT_ADMIN'],
        })
        const switchAs = async (userId: number, registrationId: number) => await eventRegistrationOperations.moveToSlot({
            params: { registrationId },
            data: { slotId: slots[2].id },
            session: await sessionOf(userId),
        })

        await expect(switchAs(userIds[1], own.id)).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        await expect(switchAs(userIds[1], guest.id))
            .rejects.toMatchObject(refusedWith('Tidsluken til en gjest byttes av arrangørene.'))
        await expect(eventRegistrationOperations.destroy({
            params: { registrationId: guest.id },
            session: await sessionOf(userIds[1]),
        })).rejects.toMatchObject(refusedWith('Bare arrangørene kan melde av en gjest.'))
        await switchAs(userIds[0], own.id)
        expect(await holderOf(slots[2].id)).toBe(userIds[0])
    })
})

describe('switching slot at the same instant', () => {
    test('of two into one free slot, lets one in and tells the other it is taken', async () => {
        const { eventId, variant, slots } = await createSlottedEvent('Bytter samtidig', [
            { places: 4, visibilityRequirements: open },
        ])
        const { id: first } = await register(eventId, userIds[0], slots[0].id)
        const { id: second } = await register(eventId, userIds[1], slots[1].id)

        for (let round = 0; round < 20; round++) {
            const free = await prisma.eventSlot.findFirstOrThrow({
                where: { variantId: variant.id, registration: null },
                orderBy: { start: round % 2 === 0 ? 'asc' : 'desc' },
            })
            const switches = await Promise.allSettled([moveToSlot(first, free.id), moveToSlot(second, free.id)])

            expect(switches.filter(attempt => attempt.status === 'fulfilled')).toHaveLength(1)
            const refused = switches.filter(attempt => attempt.status === 'rejected')
            expect(refused).toHaveLength(1)
            expect(refused[0].reason).toMatchObject(refusedWith('Tidsluken er tatt. Velg en annen.'))
            expect(await prisma.eventRegistration.count({
                where: { slotId: { not: null }, quota: { variantId: variant.id } },
            })).toBe(2)
        }
    })

    test('against a pick of the same slot, lets one have it and tells the other it is taken', async () => {
        const { eventId, variant, slots } = await createSlottedEvent('Bytter mot påmelding', [
            { places: 3, visibilityRequirements: open },
        ])
        const switching = await register(eventId, userIds[0], slots[0].id)
        const picking = userIds[1]

        for (let round = 0; round < 20; round++) {
            const free = await prisma.eventSlot.findFirstOrThrow({
                where: { variantId: variant.id, registration: null },
                orderBy: { start: round % 2 === 0 ? 'asc' : 'desc' },
            })
            const lead = (round % 5) * 3
            const attempts = await Promise.allSettled([
                after(round % 2 === 0 ? lead : 0, () => moveToSlot(switching.id, free.id)),
                after(round % 2 === 0 ? 0 : lead, () => register(eventId, picking, free.id)),
            ])

            expect(attempts.filter(attempt => attempt.status === 'fulfilled')).toHaveLength(1)
            const refused = attempts.filter(attempt => attempt.status === 'rejected')
            expect(refused).toHaveLength(1)
            expect(refused[0].reason).toMatchObject(refusedWith('Tidsluken er tatt. Velg en annen.'))
            const picked = await prisma.eventRegistration.findFirst({
                where: { userId: picking, quota: { variantId: variant.id } },
            })
            if (picked) await removeAsAdmin(picked.id)
        }
    })
})

// A server of the release before slots registers and saves places as on a list, so these are written past the operations.
describe('what a server of the release before slots has left on a slotted variant', () => {
    test('is a place without a slot, which the next sign-up gives the earliest free one', async () => {
        const { eventId, variant, quotas, slots } = await createSlottedEvent('Plass uten tidsluke', [
            { places: 3, visibilityRequirements: open },
        ])
        await prisma.eventRegistration.create({ data: { state: 'IN_QUOTA', quotaId: quotas[0].id, userId: userIds[0] } })

        expect(await register(eventId, userIds[1], slots[0].id)).toMatchObject({ slotId: slots[0].id })
        expect(await registrationOf(userIds[0], variant.id)).toMatchObject({ slotId: slots[1].id })
    })

    test('is given a slot also by one who joins the waiting list of a full variant', async () => {
        const { eventId, variant, quotas, slots } = await createSlottedEvent('Full, og en uten tidsluke')
        await register(eventId, userIds[0], slots[0].id)
        await prisma.eventRegistration.create({ data: { state: 'IN_QUOTA', quotaId: quotas[0].id, userId: userIds[1] } })

        expect(await register(eventId, userIds[2])).toMatchObject({ state: 'WAITING_LIST', slotId: null })
        expect(await registrationOf(userIds[1], variant.id)).toMatchObject({ slotId: slots[1].id })
    })

    test('is more places than slots, which take no one off the waiting list and refuse no one leaving', async () => {
        const { eventId, variant, quotas, slots } = await createSlottedEvent('Flere plasser enn tidsluker')
        const first = await register(eventId, userIds[0], slots[0].id)
        await register(eventId, userIds[1], slots[1].id)
        await prisma.eventQuota.update({ where: { id: quotas[0].id }, data: { places: 4 } })
        await prisma.eventRegistration.create({ data: { state: 'IN_QUOTA', quotaId: quotas[0].id, userId: userIds[2] } })

        expect(await register(eventId, userIds[3])).toMatchObject({ state: 'WAITING_LIST', slotId: null })
        expect(await registrationOf(userIds[2], variant.id)).toMatchObject({ state: 'IN_QUOTA', slotId: null })

        await removeAsAdmin(first.id)
        expect(await registrationOf(userIds[2], variant.id)).toMatchObject({ slotId: slots[0].id })
        expect(await registrationOf(userIds[3], variant.id)).toMatchObject({ state: 'WAITING_LIST' })
    })

    test('is more places than slots, where an administrator moves no one off the waiting list', async () => {
        const { eventId, variant, quotas, slots } = await createSlottedEvent('Flyttes ikke inn uten tidsluke')
        await register(eventId, userIds[0], slots[0].id)
        await register(eventId, userIds[1], slots[1].id)
        const waiting = await register(eventId, userIds[2])
        await prisma.eventQuota.update({ where: { id: quotas[0].id }, data: { places: 3 } })

        await expect(eventRegistrationOperations.moveToQuota.internalCall({
            params: { registrationId: waiting.id },
            data: { quotaId: quotas[0].id },
        })).rejects.toMatchObject(refusedWith('Ingen tidsluke er ledig.'))
        expect(await registrationOf(userIds[2], variant.id)).toMatchObject({ state: 'WAITING_LIST', slotId: null })
        expect(notifySpy).not.toHaveBeenCalled()
    })

    test('is one with a place and no slot, whom no one moved off the waiting list goes past', async () => {
        const { eventId, variant, quotas, slots } = await createSlottedEvent('Flyttes ikke forbi en uten tidsluke')
        await register(eventId, userIds[0], slots[0].id)
        const waiting = await prisma.eventRegistration.create({
            data: { state: 'WAITING_LIST', waitingListVariantId: variant.id, userId: userIds[1] },
        })
        await prisma.eventRegistration.create({ data: { state: 'IN_QUOTA', quotaId: quotas[0].id, userId: userIds[2] } })
        await prisma.eventQuota.update({ where: { id: quotas[0].id }, data: { places: 3 } })

        await expect(eventRegistrationOperations.moveToQuota.internalCall({
            params: { registrationId: waiting.id },
            data: { quotaId: quotas[0].id },
        })).rejects.toMatchObject(refusedWith('Ingen tidsluke er ledig.'))
        expect(await registrationOf(userIds[1], variant.id)).toMatchObject({ state: 'WAITING_LIST', slotId: null })
        expect(notifySpy).not.toHaveBeenCalled()
    })
})

describe('a list variant', () => {
    test('hands out places without slots, and tells the promoted of no slot', async () => {
        const event = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'Liste som før',
                location: 'Lophtet',
                ...time,
                takesRegistration: true,
                places: 1,
                waitingList: true,
                ...period,
                visibilityAdminRequirements: [{ conditions: [] }],
            },
        })

        const seated = await register(event.id, userIds[0])
        const waiting = await register(event.id, userIds[1])
        expect(seated).toMatchObject({ state: 'IN_QUOTA', slotId: null })
        expect(waiting).toMatchObject({ state: 'WAITING_LIST', slotId: null })

        await removeAsAdmin(seated.id)
        expect(await prisma.eventRegistration.findUniqueOrThrow({ where: { id: waiting.id } }))
            .toMatchObject({ state: 'IN_QUOTA', slotId: null })
        expect(notifySpy).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ message: expect.stringContaining('arrangementet Liste som før. Hvis') }),
        }))
    })
})
