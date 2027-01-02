import { createEventWithSlots } from 'tests/eventSetup'
import { createTestUser } from 'tests/users'
import { recordSentMail, refusedWith } from 'tests/utils'
import { displayDate } from '@/lib/dates/displayDate'
import { prisma } from '@/prisma-pn-client-instance'
import { eventDeregistrationOperations } from '@/services/events/deregistration/operations'
import { eventDotRules } from '@/services/events/dotRules'
import { eventNotificationOperations } from '@/services/events/notifications/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { afterAll, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { Prisma } from '@/prisma-generated-pn-types'

const HOUR = 60 * 60 * 1000
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR)
const open = { registrationStart: inHours(-1), registrationEnd: inHours(24) }
const notOpenYet = { registrationStart: inHours(1), registrationEnd: inHours(24) }
const closed = { registrationStart: inHours(-2), registrationEnd: inHours(-1) }

const ordinary = { bindingRegistration: false, eventStart: inHours(48), requiresPhoneNumber: false }
const binding = { bindingRegistration: true }
const started = { eventStart: inHours(-0.5) }

const notifySpy = jest.spyOn(eventNotificationOperations.internal.createInfoNotification, 'internalCall')
const dotSteps = jest.replaceProperty(eventDotRules, 'atRegistration', [
    { activeDots: 1, punishment: { type: 'timeout', punishmentMinutes: 3 * 60 } },
    { activeDots: 2, punishment: { type: 'ban' } },
])
let organiserId: number
let usersMade = 0

beforeAll(async () => {
    organiserId = await createUserId()
})

beforeEach(() => {
    notifySpy.mockResolvedValue({ notification: null })
    recordSentMail()
})

afterAll(() => {
    dotSteps.restore()
    notifySpy.mockRestore()
})

// Where more than one refusal holds, the one said is the first of them.
describe('registering is refused', () => {
    test('one banned by their dots, also when they are registered already', async () => {
        const event = await createEvent()
        const userId = await createUserId()
        await event.register(userId, event.slotIds[0])
        await giveDots(userId, 2)

        await expect(event.register(userId))
            .rejects.toMatchObject(refusedWith('Du har for mange prikker til å melde deg på arrangementer.'))
    })

    test('one registered already, also once registration has closed', async () => {
        const event = await createEvent()
        const userId = await createUserId()
        await event.register(userId, event.slotIds[0])
        await event.change({ variant: closed })

        await expect(event.register(userId))
            .rejects.toMatchObject(refusedWith('Brukeren er allerede påmeldt denne varianten av arrangementet.'))
    })

    test('one with a place in another variant of the event, also once registration has closed', async () => {
        const event = await createEvent()
        const userId = await createUserId()
        await event.register(userId, event.slotIds[0])
        const { id: variantId } = await prisma.eventVariant.create({
            data: { eventId: event.id, order: 1, name: 'En annen variant', ...closed },
        })

        await expect(eventRegistrationOperations.create.internalCall({ params: { eventId: event.id, userId, variantId } }))
            .rejects.toMatchObject(refusedWith('Brukeren har allerede plass i en annen variant av arrangementet.'))
    })

    test('where no quota has places, also once registration has closed', async () => {
        const event = await createEvent()
        await event.change({ variant: closed })
        await prisma.eventQuota.updateMany({ where: { variantId: event.variantId }, data: { places: 0 } })

        await expect(event.register(await createUserId()))
            .rejects.toMatchObject(refusedWith('Arrangementet har ikke påmelding.'))
    })

    test('once registration has closed, also one whose dots hold them back past that', async () => {
        const event = await createEvent()
        await event.change({ variant: closed })
        const heldBack = await createUserId()
        await giveDots(heldBack, 1)

        for (const userId of [await createUserId(), heldBack]) {
            await expect(event.register(userId)).rejects.toMatchObject(refusedWith('Påmeldingen er stengt.'))
        }
    })

    test('before registration opens, and longer one held back by dots, who is told until when', async () => {
        const event = await createEvent()
        await event.change({ variant: notOpenYet })
        const heldBack = await createUserId()
        await giveDots(heldBack, 1)
        const opensForThem = displayDate(new Date(notOpenYet.registrationStart.getTime() + 3 * HOUR))

        await expect(event.register(await createUserId()))
            .rejects.toMatchObject(refusedWith('Påmeldingen har ikke åpnet ennå.'))
        await expect(event.register(heldBack))
            .rejects.toMatchObject(refusedWith(`Du har prikker og kan derfor først melde deg på ${opensForThem}.`))
    })

    test('for the period before the seat, the seat before the phone number and the number before the slot', async () => {
        const linked = await createEvent()
        const event = await createEvent()
        const slotTaken = event.slotIds[0]
        await event.register(await createUserId(), slotTaken)
        const requirements = {
            requiresPhoneNumber: true,
            requiresLinkedEventSeat: true,
            linkedEvent: { connect: { id: linked.id } },
        }
        await event.change({ event: requirements, variant: closed })
        const userId = await createUserId()
        const refusal = () => expect(event.register(userId, slotTaken)).rejects

        await refusal().toMatchObject(refusedWith('Påmeldingen er stengt.'))
        await event.change({ event: requirements })
        await refusal().toMatchObject(refusedWith(
            'Du må ha plass på Testarrangement for å melde deg på. En plass på ventelisten holder ikke.'
        ))
        await linked.register(userId, linked.slotIds[0])
        await refusal().toMatchObject(refusedWith(
            'Du må legge inn mobilnummeret ditt på profilen din for å melde deg på dette arrangementet.'
        ))
        await prisma.user.update({ where: { id: userId }, data: { mobile: '12345678' } })
        await refusal().toMatchObject(refusedWith('Tidsluken er tatt. Velg en annen.'))
    })
})

describe('leaving is refused one with a place', () => {
    const isBinding = 'Påmeldingen er bindende. Ta kontakt med arrangørene om du ikke kan komme.'

    test.each([
        ['on a binding event', { event: binding }, isBinding],
        ['on a binding event whose registration has closed', { event: binding, variant: closed }, isBinding],
        [
            'once registration has closed',
            { variant: closed },
            'Du kan ikke melde deg av etter påmeldingsfristen. Ta kontakt med arrangørene.',
        ],
    ])('%s, and not an administrator', async (_name, change, refusal) => {
        const event = await createEvent()
        const { id: registrationId } = await event.register(await createUserId(), event.slotIds[0])
        await event.change(change)

        await expect(eventRegistrationOperations.destroy.internalCall({ params: { registrationId } }))
            .rejects.toMatchObject(refusedWith(refusal))
        await eventRegistrationOperations.destroyAsAdmin.internalCall({ params: { registrationId } })
        expect(await prisma.eventRegistration.count({ where: { id: registrationId } })).toBe(0)
    })
})

describe('switching slot is refused', () => {
    test.each([['before registration opens', notOpenYet], ['once registration has closed', closed]])(
        '%s, and not an administrator',
        async (_name, variant) => {
            const event = await createEvent()
            const [held, free] = event.slotIds
            const { id: registrationId } = await event.register(await createUserId(), held)
            await event.change({ variant })
            const move = { params: { registrationId }, data: { slotId: free } }

            await expect(eventRegistrationOperations.moveToSlot.internalCall(move))
                .rejects.toMatchObject(refusedWith('Tidsluken kan bare byttes mens påmeldingen er åpen.'))
            await eventRegistrationOperations.moveToSlotAsAdmin.internalCall(move)
            expect(await prisma.eventRegistration.findUniqueOrThrow({ where: { id: registrationId } }))
                .toMatchObject({ slotId: free })
        },
    )

    test('one who holds none, also once registration has closed', async () => {
        const event = await createEvent()
        for (const slotId of event.slotIds) await event.register(await createUserId(), slotId)
        const { id: registrationId } = await event.register(await createUserId())
        await event.change({ variant: closed })

        await expect(eventRegistrationOperations.moveToSlot.internalCall({
            params: { registrationId },
            data: { slotId: event.slotIds[0] },
        })).rejects.toMatchObject(refusedWith('Påmeldingen har ingen tidsluke å bytte.'))
    })
})

describe('the note of a registration', () => {
    test('is edited until registration closes, with a place and without, and refused after', async () => {
        const event = await createEvent()
        const registrations = [
            await event.register(await createUserId(), event.slotIds[0]),
            await event.register(await createUserId(), event.slotIds[1]),
            await event.register(await createUserId()),
        ]
        expect(registrations.map(({ state }) => state)).toEqual(['IN_QUOTA', 'IN_QUOTA', 'WAITING_LIST'])
        const editNote = (registrationId: number, note: string) => (
            eventRegistrationOperations.updateNotes.internalCall({ params: { registrationId }, data: { note } })
        )
        const notes = async () => (await prisma.eventRegistration.findMany({
            where: { id: { in: registrations.map(({ id }) => id) } },
        })).map(({ note }) => note)

        await event.change({ event: binding })
        for (const { id } of registrations) await editNote(id, 'Vegetar')
        await event.change({ variant: closed })
        for (const { id } of registrations) {
            await expect(editNote(id, 'Allergisk'))
                .rejects.toMatchObject(refusedWith('Kan ikke endre påmelding etter påmeldingsfristen.'))
        }
        expect(await notes()).toEqual(['Vegetar', 'Vegetar', 'Vegetar'])
    })
})

describe('asking to be deregistered', () => {
    test('is refused for the first of what stands in the way', async () => {
        const event = await createEvent()
        const userId = await createUserId()
        const { id: registrationId } = await event.register(userId, event.slotIds[0])
        const refusal = (toldDots = 0) => expect(eventDeregistrationOperations.request.internalCall({
            params: { registrationId, toldDots },
            data: { reason: '' },
        })).rejects
        const attendedAt = (at: Date | null) => prisma.eventRegistration.update({
            where: { id: registrationId },
            data: { attendedAt: at },
        })

        await event.change({ event: started })
        await attendedAt(new Date())
        await refusal().toMatchObject(refusedWith('Du kan bare be om å bli meldt av når påmeldingen er bindende.'))
        await event.change({ event: { ...started, ...binding } })
        await refusal().toMatchObject(refusedWith('Arrangementet har startet. Ta kontakt med arrangørene.'))

        await event.change({ event: binding })
        await prisma.eventDeregistrationRequest.create({
            data: { eventId: event.id, userId, registrationId, requestedAt: new Date(), state: 'OPEN' },
        })
        await refusal().toMatchObject(refusedWith('Påmeldingen er markert som møtt, så den kan ikke meldes av.'))
        await attendedAt(null)
        await refusal(4).toMatchObject({
            errorCode: 'DUPLICATE',
            ...refusedWith('Du har allerede bedt om å bli meldt av.'),
        })
    })
})

/** A published event with two slots, open for registration. `change` sets it back to that but for what it is given. */
async function createEvent() {
    const { eventId, variant, slots } = await createEventWithSlots({
        name: 'Testarrangement',
        time: { eventStart: ordinary.eventStart, eventEnd: inHours(51) },
        period: open,
        quotas: [{ places: 2, visibilityRequirements: [] }],
        waitingList: true,
    })
    await prisma.event.update({ where: { id: eventId }, data: { published: true, canBeViewedBy: 'ALL' } })
    return {
        id: eventId,
        variantId: variant.id,
        slotIds: slots.map(slot => slot.id),
        register: (userId: number, slotId?: number) => (
            eventRegistrationOperations.create.internalCall({ params: { eventId, userId, slotId } })
        ),
        change: async (changed: { event?: Prisma.EventUpdateInput, variant?: typeof open }) => {
            await prisma.event.update({ where: { id: eventId }, data: { ...ordinary, ...changed.event } })
            await prisma.eventVariant.update({ where: { id: variant.id }, data: { ...open, ...changed.variant } })
        },
    }
}

async function createUserId() {
    usersMade += 1
    return (await createTestUser(`registration-refusals-${usersMade}`)).id
}

function giveDots(userId: number, value: number) {
    return prisma.dot.create({ data: { userId, accuserId: organiserId, value, reason: 'Møtte ikke opp' } })
}
