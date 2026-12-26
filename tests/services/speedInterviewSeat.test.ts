import { activeMembersOf, testSession } from 'tests/utils'
import { queriesWaitForALock, settled, whileLocked } from 'tests/eventLock'
import { prisma } from '@/prisma-pn-client-instance'
import { Session } from '@/auth/session/Session'
import { eventOperations } from '@/services/events/operations'
import { eventNotificationOperations } from '@/services/events/notifications/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { lockEvent } from '@/services/events/registration/queue'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerMovementOperations } from '@/services/ledger/movements/operations'
import { eventVariantOperations } from '@/services/events/variants/operations'
import { slotScheduleSetupOf } from '@/services/events/slots/schedule'
import { Smorekopp } from '@/services/error'
import { userOperations } from '@/services/users/operations'
import { afterAll, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'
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
const PRICE = 50_00
const hiddenRefusal = 'Du kan ikke melde deg på dette arrangementet.'
const refusalNaming = (name: string) => `Du må ha plass på ${name} for å melde deg på. En plass på ventelisten holder ikke.`
const refusedWith = (message: string) => ({ errors: [expect.objectContaining({ message })] })

const notifySpy = jest.spyOn(eventNotificationOperations.internal.createInfoNotification, 'internalCall')
const subscribe = eventNotificationOperations.internal.subscribeToInfoChannel
const subscribeOriginal = subscribe.internalCall.bind(subscribe)
const subscribeSpy = jest.spyOn(subscribe, 'internalCall')
/** Runs inside the transaction of a registration, once it is placed and before it is saved. */
let whileRegistering: (() => Promise<void>) | null = null

let users: UserFiltered[]
let administrators: VisibilityRequirement[]

beforeAll(async () => {
    users = await Promise.all(Array.from({ length: 6 }, (_, index) => userOperations.create.internalCall({
        data: {
            email: `presentation-seat-${index}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: `Testesen ${index}`,
            username: `presentation-seat-${index}`,
            emailVerified: new Date().toISOString(),
        },
    })))
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    const group = await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order,
            manualGroup: { create: { name: 'seat-admins', shortName: 'seat-admins' } },
        },
    })
    administrators = [{ conditions: [activeMembersOf(group.id)] }]
})

beforeEach(() => {
    whileRegistering = null
    subscribeSpy.mockImplementation(async (...args) => {
        await whileRegistering?.()
        return await subscribeOriginal(...args)
    })
})

afterAll(() => {
    subscribeSpy.mockRestore()
    notifySpy.mockRestore()
})

const sessionOf = (user: UserFiltered) => testSession({ user })

async function createEvent(
    kind: 'COMPANY_PRESENTATION' | 'SPEED_INTERVIEW',
    name: string,
    { places = 2, published = true, slotted = false } = {},
) {
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: { kind, name, location: 'Realfagbygget', ...time, visibilityAdminRequirements: administrators },
    })
    await eventOperations.saveSetup.internalCall({
        params: { id },
        data: {
            waitingList: true,
            bindingRegistration: false,
            requiresPhoneNumber: false,
            variants: [{
                name: 'Påmelding',
                ...period,
                ...(slotted ? slotsFor(places) : {}),
                quotas: [{ name: 'Alle', places, visibilityRequirements: [] }],
            }],
        },
    })
    if (published) await prisma.event.update({ where: { id }, data: { published: true, canBeViewedBy: 'ALL' } })
    return id
}

type Requirement = { linkedEventId?: number | null, requiresLinkedEventSeat?: boolean }

const setRequirement = (id: number, data: Requirement) => (
    eventOperations.saveSetup.internalCall({ params: { id }, data })
)

/** A presentation, and a speed interview linked to it that requires a seat on it. */
async function createLinked(
    name: string,
    options: { presentationPublished?: boolean, slotted?: boolean, places?: number } = {},
) {
    const presentation = await createEvent('COMPANY_PRESENTATION', `Presentasjon: ${name}`, {
        places: 2,
        published: options.presentationPublished ?? true,
    })
    const interview = await createEvent('SPEED_INTERVIEW', `Intervju: ${name}`, {
        places: options.places ?? 3,
        slotted: options.slotted,
    })
    await setRequirement(interview, { linkedEventId: presentation, requiresLinkedEventSeat: true })
    return { presentation, interview }
}

const register = (eventId: number, user: UserFiltered, session: AnySession = sessionOf(user), slotId?: number) => (
    eventRegistrationOperations.create({ params: { eventId, userId: user.id, slotId }, session })
)

const seat = (eventId: number, user: UserFiltered) => eventRegistrationOperations.createAsAdmin.internalCall({
    params: { eventId },
    data: { userId: user.id },
})

const removeAsAdmin = (registrationId: number) => eventRegistrationOperations.destroyAsAdmin.internalCall({
    params: { registrationId },
})

const destroy = (eventId: number) => eventOperations.destroy.internalCall({ params: { id: eventId } })

const linkedOfInterview = async (id: number) => (
    await prisma.event.findUniqueOrThrow({ where: { id }, select: { linkedEventId: true } })
).linkedEventId

const registrationOf = (eventId: number, user: UserFiltered) => prisma.eventRegistration.findFirst({
    where: { userId: user.id, OR: [{ quota: { variant: { eventId } } }, { waitingListVariant: { eventId } }] },
})

async function idOfRegistration(eventId: number, user: UserFiltered) {
    const registration = await registrationOf(eventId, user)
    if (!registration) throw new Error(`${user.username} is not registered for event ${eventId}`)
    return registration.id
}

describe('a speed interview that requires a seat on its presentation', () => {
    test('refuses a user without a seat while it is on, and lets them in once it is off', async () => {
        const { interview } = await createLinked('Uten plass')
        const [user] = users

        await expect(register(interview, user)).rejects.toMatchObject(refusedWith(refusalNaming('Presentasjon: Uten plass')))
        expect(await registrationOf(interview, user)).toBeNull()

        await setRequirement(interview, { requiresLinkedEventSeat: false })
        await register(interview, user)
        expect(await registrationOf(interview, user)).toMatchObject({ state: 'IN_QUOTA' })
    })

    test('lets in a user with a seat, and not one on the waiting list of the presentation', async () => {
        const { presentation, interview } = await createLinked('Med plass')
        const [first, second, third] = users
        await seat(presentation, first)
        await seat(presentation, second)
        await seat(presentation, third)
        expect(await registrationOf(presentation, third)).toMatchObject({ state: 'WAITING_LIST' })

        await register(interview, first)
        expect(await registrationOf(interview, first)).toMatchObject({ state: 'IN_QUOTA' })
        await expect(register(interview, third)).rejects.toMatchObject(refusedWith(refusalNaming('Presentasjon: Med plass')))
    })

    test('tells a user without a seat of the seat, also when the slot they pick is taken', async () => {
        const { presentation, interview } = await createLinked('Opptatt tidsluke', { slotted: true, places: 2 })
        const [holder, without] = users
        await seat(presentation, holder)
        const [slot] = await prisma.eventSlot.findMany({ where: { variant: { eventId: interview } } })
        await register(interview, holder, sessionOf(holder), slot.id)

        await expect(register(interview, without, sessionOf(without), slot.id))
            .rejects.toMatchObject(refusedWith(refusalNaming('Presentasjon: Opptatt tidsluke')))
    })

    test('is not in force without the link', async () => {
        const { interview } = await createLinked('Uten kobling')
        await setRequirement(interview, { linkedEventId: null })

        await register(interview, users[0])
        expect(await registrationOf(interview, users[0])).toMatchObject({ state: 'IN_QUOTA' })
        const linked = await eventOperations.readLinked({ params: { id: interview }, session: sessionOf(users[0]) })
        expect(linked.requiresLinkedEventSeat).toBe(false)
    })

    test('does not hold an administrator registering someone, nor a guest', async () => {
        const { interview } = await createLinked('Administrator')

        await seat(interview, users[0])
        await eventRegistrationOperations.createGuest.internalCall({
            params: { eventId: interview },
            data: { name: 'Gjest', note: '' },
        })
        expect(await registrationOf(interview, users[0])).toMatchObject({ state: 'IN_QUOTA' })
        expect(await prisma.eventRegistration.count({
            where: { contactId: { not: null }, quota: { variant: { eventId: interview } } },
        })).toBe(1)
    })

    test('gives a freed slot to the first who waits with a seat, past one who lost theirs', async () => {
        const { presentation, interview } = await createLinked('Ledig tidsluke', { slotted: true, places: 1 })
        const [holder, lost, kept] = users
        await prisma.eventQuota.updateMany({ where: { variant: { eventId: presentation } }, data: { places: 3 } })
        const seats = []
        for (const user of [holder, lost, kept]) seats.push(await seat(presentation, user))
        const [slot] = await prisma.eventSlot.findMany({ where: { variant: { eventId: interview } } })

        await register(interview, holder, sessionOf(holder), slot.id)
        await register(interview, lost)
        await register(interview, kept)
        await removeAsAdmin(seats[1].id)

        await removeAsAdmin(await idOfRegistration(interview, holder))

        expect(await registrationOf(interview, kept)).toMatchObject({ state: 'IN_QUOTA', slotId: slot.id })
        expect(await registrationOf(interview, lost)).toMatchObject({ state: 'WAITING_LIST', slotId: null })
    })

    test('gives a freed place to a guest who waits, who can hold no seat', async () => {
        const { presentation, interview } = await createLinked('Gjest venter', { places: 1 })
        const [holder] = users
        await seat(presentation, holder)
        await register(interview, holder)
        const guest = await eventRegistrationOperations.createGuest.internalCall({
            params: { eventId: interview },
            data: { name: 'Gjest som venter', note: '' },
        })
        expect(guest.state).toBe('WAITING_LIST')

        await removeAsAdmin(await idOfRegistration(interview, holder))

        expect(await prisma.eventRegistration.findUniqueOrThrow({ where: { id: guest.id } }))
            .toMatchObject({ state: 'IN_QUOTA' })
    })

    test('lets one with a place move up to a quota before theirs, though they have lost their seat', async () => {
        const { presentation, interview } = await createLinked('To kvoter')
        const [first, moving, waiting] = users
        const variant = await prisma.eventVariant.findFirstOrThrow({
            where: { eventId: interview },
            include: { quotas: true },
        })
        await eventOperations.saveSetup.internalCall({
            params: { id: interview },
            data: {
                variants: [{
                    id: variant.id,
                    name: variant.name,
                    ...period,
                    quotas: [
                        { id: variant.quotas[0].id, name: 'Første', places: 1, visibilityRequirements: [] },
                        { name: 'Andre', places: 1, visibilityRequirements: [] },
                    ],
                }],
            },
        })
        await prisma.eventQuota.updateMany({ where: { variant: { eventId: presentation } }, data: { places: 3 } })
        const presentationSeats = []
        for (const user of [first, moving, waiting]) presentationSeats.push(await seat(presentation, user))
        for (const user of [first, moving, waiting]) await register(interview, user)
        const [firstQuota] = await prisma.eventQuota.findMany({
            where: { variant: { eventId: interview } },
            orderBy: { order: 'asc' },
        })
        expect(await registrationOf(interview, first)).toMatchObject({ quotaId: firstQuota.id })
        await removeAsAdmin(presentationSeats[1].id)

        await removeAsAdmin(await idOfRegistration(interview, first))

        expect(await registrationOf(interview, moving)).toMatchObject({ state: 'IN_QUOTA', quotaId: firstQuota.id })
    })

    test('keeps a registration when the seat is lost after it', async () => {
        const { presentation, interview } = await createLinked('Mister plassen etterpå')
        const presentationSeat = await seat(presentation, users[0])
        await register(interview, users[0])

        await removeAsAdmin(presentationSeat.id)

        expect(await registrationOf(interview, users[0])).toMatchObject({ state: 'IN_QUOTA' })
    })
})

/**
 * Registers the user for the speed interview, and removes their seat on the presentation while the
 * registration is placed and not yet saved. Whether the seat was gone before it was saved.
 */
async function registerWhileSeatIsRemoved(presentation: number, interview: number, user: UserFiltered) {
    const presentationSeat = await seat(presentation, user)
    let removal: Promise<unknown> = Promise.resolve()
    let removedWhileRegistering = false
    whileRegistering = async () => {
        whileRegistering = null
        let removed = false
        removal = removeAsAdmin(presentationSeat.id).then(() => {
            removed = true
        })
        await new Promise(resolve => setTimeout(resolve, 150))
        removedWhileRegistering = removed
    }
    await register(interview, user)
    await removal
    return removedWhileRegistering
}

test('two who paid into one account are removed from the interview and its presentation at once', async () => {
    const { presentation, interview } = await createLinked('Samme konto', { places: 1 })
    const accountId = await takePaymentInto([presentation, interview])
    const [interviewed, waiting, seated] = users
    await prisma.eventQuota.updateMany({ where: { variant: { eventId: presentation } }, data: { places: 3 } })
    for (const user of [interviewed, waiting, seated]) await seat(presentation, user)
    await seat(interview, interviewed)
    await seat(interview, waiting)
    await payFor(presentation, seated)
    await payFor(interview, interviewed)
    const removed = {
        interview: await idOfRegistration(interview, interviewed),
        presentation: await idOfRegistration(presentation, seated),
    }

    const { removals } = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT 1 FROM "LedgerAccount" WHERE "id" = ${accountId} FOR UPDATE`
        const fromInterview = removeAsAdmin(removed.interview)
        await queriesWaitForALock(1)
        const fromPresentation = removeAsAdmin(removed.presentation)
        await queriesWaitForALock(2)
        return { removals: Promise.all([fromInterview, fromPresentation]) }
    }, { timeout: 20_000 })
    await removals

    expect(await registrationOf(interview, waiting)).toMatchObject({ state: 'IN_QUOTA' })
    expect(await registrationOf(presentation, seated)).toBeNull()
})

describe('a save that removes everyone who paid, beside a paid removal from the presentation on the same account', () => {
    test.each([
        { change: 'links the presentation', linkedBefore: false, requirement: { requiresLinkedEventSeat: false } },
        { change: 'starts to require a seat', linkedBefore: true, requirement: { requiresLinkedEventSeat: true } },
    ])('goes through when it $change', async ({ change, linkedBefore, requirement }) => {
        const presentation = await createEvent('COMPANY_PRESENTATION', `Presentasjon: ${change}`)
        const interview = await createEvent('SPEED_INTERVIEW', `Intervju: ${change}`, { places: 1, slotted: true })
        const accountId = await takePaymentInto([presentation, interview])
        const [interviewed, waiting, seated] = users
        const [slot] = await prisma.eventSlot.findMany({ where: { variant: { eventId: interview } } })
        const { id: interviewedId } = await eventRegistrationOperations.createAsAdmin.internalCall({
            params: { eventId: interview },
            data: { userId: interviewed.id, slotId: slot.id },
        })
        const { id: seatedId } = await seat(presentation, seated)
        await payFor(interview, interviewed)
        await payFor(presentation, seated)
        const withoutPlaces = { name: 'Uten plasser', registrationType: 'LIST' as const, ...period }
        const { id: withoutPlacesId } = await eventVariantOperations.internal.create.internalCall({
            params: { eventId: interview },
            data: withoutPlaces,
        })
        await eventRegistrationOperations.createAsAdmin.internalCall({
            params: { eventId: interview },
            data: { userId: waiting.id, variantId: withoutPlacesId },
        })
        if (linkedBefore) await setRequirement(interview, { linkedEventId: presentation })
        const slotted = await prisma.eventVariant.findFirstOrThrow({
            where: { eventId: interview, registrationType: 'SLOTTED' },
            select: { id: true, quotas: { select: { id: true } } },
        })

        const { saving, removal } = await prisma.$transaction(async tx => {
            await tx.$queryRaw`SELECT 1 FROM "LedgerAccount" WHERE "id" = ${accountId} FOR UPDATE`
            const save = settled(eventOperations.saveSetup.internalCall({
                params: { id: interview },
                data: {
                    linkedEventId: presentation,
                    ...requirement,
                    variants: [
                        {
                            id: slotted.id,
                            name: 'Påmelding',
                            ...period,
                            ...slotsFor(2),
                            slotPlacing: {
                                removeEveryone: true,
                                chosen: [],
                                placing: { removeEveryone: true, registrationIds: [interviewedId] },
                            },
                            quotas: [{ id: slotted.quotas[0].id, name: 'Alle', places: 2, visibilityRequirements: [] }],
                        },
                        { id: withoutPlacesId, ...withoutPlaces, quotas: [] },
                    ],
                },
            }))
            await queriesWaitForALock(1)
            const removing = settled(removeAsAdmin(seatedId))
            await queriesWaitForALock(2)
            return { saving: save, removal: removing }
        }, { timeout: 20_000 })

        expect(await Promise.all([saving, removal])).toEqual([
            expect.objectContaining({ ok: true }),
            expect.objectContaining({ ok: true }),
        ])
        expect(await linkedOfInterview(interview)).toBe(presentation)
        expect(await registrationOf(interview, interviewed)).toBeNull()
        expect(await registrationOf(presentation, seated)).toBeNull()
    }, 30_000)
})

describe('the seat being lost while registering', () => {
    test('is lost only once the registration is saved, which never stands on a seat lost before it', async () => {
        const { presentation, interview } = await createLinked('Samtidig tap')
        const [user] = users

        for (let round = 0; round < 6; round++) {
            expect(await registerWhileSeatIsRemoved(presentation, interview, user)).toBe(false)
            expect(await registrationOf(presentation, user)).toBeNull()
            await removeAsAdmin(await idOfRegistration(interview, user))
        }
    })

    test('at once, either lets the registration in on the seat or refuses it, and never fails otherwise', async () => {
        const { presentation, interview } = await createLinked('Samtidig')
        const [user] = users

        for (let round = 0; round < 20; round++) {
            const presentationSeat = await seat(presentation, user)
            const delay = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds))
            const [registration, removal] = await Promise.allSettled([
                delay(round % 3).then(() => register(interview, user)),
                delay((round + 1) % 3).then(() => removeAsAdmin(presentationSeat.id)),
            ])

            expect(removal.status).toBe('fulfilled')
            if (registration.status === 'rejected') {
                expect(registration.reason).toMatchObject(refusedWith(refusalNaming('Presentasjon: Samtidig')))
            } else {
                await removeAsAdmin(registration.value.id)
            }
        }
    })
})

describe('what is said of a presentation the viewer may not see', () => {
    const companyUser = Session.fromJsObject({
        user: null,
        companyUser: {
            id: 4,
            email: 'kari@example.com',
            firstname: 'Kari',
            lastname: 'Nordmann',
            admin: false,
            company: { id: 999999, name: 'Bedrift AS' },
        },
        permissions: [],
        memberships: [],
    })

    test('is nothing, in the read, the refusal and whether the seat is held', async () => {
        const { interview } = await createLinked('Hemmelig', { presentationPublished: false })
        const [user] = users

        for (const session of [sessionOf(user), testSession({}), companyUser]) {
            const read = await eventOperations.read({ params: { id: interview }, session })
            expect(read).not.toHaveProperty('linkedEventId')
            expect(read).not.toHaveProperty('requiresLinkedEventSeat')
            expect(await eventOperations.readLinked({ params: { id: interview }, session }))
                .toEqual({ linkedEvent: null, linkedFrom: null, requiresLinkedEventSeat: false })
            expect(JSON.stringify(read)).not.toContain('Presentasjon: Hemmelig')
        }

        const refusal = await register(interview, user).catch((error: unknown) => error)
        expect(refusal).toMatchObject(refusedWith(hiddenRefusal))
        expect(JSON.stringify(refusal)).not.toContain('Presentasjon: Hemmelig')

        expect(await eventRegistrationOperations.readSeatRefusal({
            params: { eventId: interview, userId: user.id },
            session: sessionOf(user),
        })).toBe(hiddenRefusal)
    })

    test('is named once the viewer may see it', async () => {
        const { presentation, interview } = await createLinked('Synlig')
        const [user] = users

        const linked = await eventOperations.readLinked({ params: { id: interview }, session: sessionOf(user) })
        expect(linked.linkedEvent).toMatchObject({ id: presentation, name: 'Presentasjon: Synlig' })
        expect(linked.requiresLinkedEventSeat).toBe(true)

        const refusalShown = () => eventRegistrationOperations.readSeatRefusal({
            params: { eventId: interview, userId: user.id },
            session: sessionOf(user),
        })
        const refused = await register(interview, user).catch((error: unknown) => error)
        expect(refused).toMatchObject(refusedWith(await refusalShown() ?? ''))
        expect(await refusalShown()).toBe(refusalNaming('Presentasjon: Synlig'))

        await seat(presentation, users[1])
        await seat(presentation, users[2])
        const waitingSeat = await seat(presentation, user)
        expect(waitingSeat.state).toBe('WAITING_LIST')
        expect(await refusalShown()).toBe(refusalNaming('Presentasjon: Synlig'))

        await removeAsAdmin(await idOfRegistration(presentation, users[1]))
        expect(await registrationOf(presentation, user)).toMatchObject({ state: 'IN_QUOTA' })
        expect(await refusalShown()).toBeNull()
    })

    test('is nothing when the link moves to it while a registration waits for the lock', async () => {
        const { interview } = await createLinked('Synlig før flyttingen')
        const hidden = await createEvent('COMPANY_PRESENTATION', 'Hemmelig etter flyttingen', { published: false })

        const { registering } = await prisma.$transaction(async tx => {
            await lockEvent(tx, interview)
            const answer = register(interview, users[0]).catch((error: unknown) => error)
            await queriesWaitForALock(1)
            await tx.event.update({ where: { id: interview }, data: { linkedEventId: hidden } })
            return { registering: answer }
        }, { timeout: 20_000 })

        const refusal = await registering
        expect(refusal).toMatchObject(refusedWith(hiddenRefusal))
        expect(JSON.stringify(refusal)).not.toContain('Hemmelig')
    })

    test('is nothing when it is deleted while the page asks, since no seat is required any more', async () => {
        const { presentation, interview } = await createLinked('Slettes under lesingen')

        const { reading } = await prisma.$transaction(async tx => {
            // Stops the read on the seats, between the requirement and the name.
            await tx.$executeRaw`LOCK TABLE "EventRegistration" IN ACCESS EXCLUSIVE MODE`
            const answer = eventRegistrationOperations.readSeatRefusal({
                params: { eventId: interview, userId: users[0].id },
                session: sessionOf(users[0]),
            }).catch((error: unknown) => error)
            await queriesWaitForALock(1)
            await tx.event.delete({ where: { id: presentation } })
            return { reading: answer }
        }, { timeout: 20_000 })

        expect(await reading).toBeNull()
    })
})

describe('publishing a speed interview that requires a seat', () => {
    test('waits for the presentation to be published and take registration', async () => {
        const { presentation, interview } = await createLinked('Publisering', { presentationPublished: false })
        await prisma.event.update({ where: { id: interview }, data: { published: false } })
        const asAdministrator = () => eventOperations.setPublished({
            params: { id: interview },
            data: { published: true },
            session: testSession({ permissions: ['EVENT_ADMIN'] }),
        })

        await expect(asAdministrator()).rejects.toMatchObject(
            refusedWith('Påmeldingen krever plass på bedriftspresentasjonen, som ikke er publisert.')
        )
        await prisma.event.update({ where: { id: presentation }, data: { published: true } })
        await prisma.eventQuota.updateMany({ where: { variant: { eventId: presentation } }, data: { places: 0 } })
        await expect(asAdministrator()).rejects.toMatchObject(
            refusedWith('Påmeldingen krever plass på bedriftspresentasjonen, som ikke tar påmelding.')
        )
        await prisma.eventQuota.updateMany({ where: { variant: { eventId: presentation } }, data: { places: 2 } })
        await asAdministrator()
        expect((await prisma.event.findUniqueOrThrow({ where: { id: interview } })).published).toBe(true)
    })

    test('is refused for what a save under way at the same time requires', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Kladd som kreves', { published: false })
        const interview = await createEvent('SPEED_INTERVIEW', 'Publiseres under lagring', { published: false })
        const { infoNotificationChannelId } = await prisma.event.findUniqueOrThrow({ where: { id: interview } })

        const { saving, publishing } = await prisma.$transaction(async tx => {
            // Stops the save on the channel it renames, with the link written and not yet committed.
            await tx.$queryRaw`SELECT 1 FROM "NotificationChannel" WHERE "id" = ${infoNotificationChannelId} FOR UPDATE`
            const save = eventOperations.saveSetup.internalCall({
                params: { id: interview },
                data: { name: 'Nytt navn', linkedEventId: presentation, requiresLinkedEventSeat: true },
            })
            await queriesWaitForALock(1)
            const publish = eventOperations.setPublished.internalCall({
                params: { id: interview },
                data: { published: true },
            }).catch((error: unknown) => error)
            await queriesWaitForALock(2)
            return { saving: save, publishing: publish }
        }, { timeout: 20_000 })

        await saving
        expect(await publishing).toMatchObject(
            refusedWith('Påmeldingen krever plass på bedriftspresentasjonen, som ikke er publisert.')
        )
        expect((await prisma.event.findUniqueOrThrow({ where: { id: interview } })).published).toBe(false)
    })

    describe('beside a change to the presentation', () => {
        const setPublished = (id: number, published: boolean, tx?: Prisma.TransactionClient) => (
            eventOperations.setPublished.internalCall({ prisma: tx, params: { id }, data: { published } })
        )
        const isPublished = async (id: number) => (await prisma.event.findUniqueOrThrow({ where: { id } })).published

        async function createDraftOn(name: string) {
            const linked = await createLinked(name)
            await prisma.event.update({ where: { id: linked.interview }, data: { published: false } })
            return linked
        }

        test('is refused when the presentation is being taken back to a draft', async () => {
            const { presentation, interview } = await createDraftOn('Tas tilbake først')

            const { publishing } = await prisma.$transaction(async tx => {
                await setPublished(presentation, false, tx)
                const publish = setPublished(interview, true).catch((error: unknown) => error)
                await queriesWaitForALock(1)
                return { publishing: publish }
            }, { timeout: 20_000 })

            expect(await publishing).toMatchObject(
                refusedWith('Påmeldingen krever plass på bedriftspresentasjonen, som ikke er publisert.')
            )
            expect(await isPublished(interview)).toBe(false)
        })

        test('is through before the presentation is taken back to a draft, when it came first', async () => {
            const { presentation, interview } = await createDraftOn('Tas tilbake etterpå')

            const { takingBack } = await prisma.$transaction(async tx => {
                await setPublished(interview, true, tx)
                const answer = setPublished(presentation, false)
                await queriesWaitForALock(1)
                return { takingBack: answer }
            }, { timeout: 20_000 })

            await takingBack
            expect([await isPublished(interview), await isPublished(presentation)]).toEqual([true, false])
        })

        test('is refused when a save under way takes the registration off the presentation', async () => {
            const { presentation, interview } = await createDraftOn('Stenges under publiseringen')
            const { infoNotificationChannelId } = await prisma.event.findUniqueOrThrow({ where: { id: presentation } })

            const { saving, publishing } = await prisma.$transaction(async tx => {
                // Stops the save on the channel it renames, with the variants taken away and not yet committed.
                await tx.$queryRaw`SELECT 1 FROM "NotificationChannel" WHERE "id" = ${infoNotificationChannelId} FOR UPDATE`
                const save = eventOperations.saveSetup.internalCall({
                    params: { id: presentation },
                    data: { name: 'Uten påmelding', variants: [] },
                })
                await queriesWaitForALock(1)
                const publish = setPublished(interview, true).catch((error: unknown) => error)
                await queriesWaitForALock(2)
                return { saving: save, publishing: publish }
            }, { timeout: 20_000 })

            await saving
            expect(await publishing).toMatchObject(
                refusedWith('Påmeldingen krever plass på bedriftspresentasjonen, som ikke tar påmelding.')
            )
            expect(await isPublished(interview)).toBe(false)
        })
    })

    test('says only that the presentation is not ready to one who may not see it', async () => {
        const { presentation, interview } = await createLinked('Skjult publisering', { presentationPublished: false })
        await prisma.event.update({ where: { id: interview }, data: { published: false } })
        const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
        const groupId = administrators[0].conditions[0].groupId
        const interviewAdministrator = testSession({
            user: users[5],
            memberships: [{ groupId, order, active: true, admin: false }],
        })
        await prisma.event.update({
            where: { id: presentation },
            data: { visibilityAdmin: { update: { requirements: { deleteMany: {} } } } },
        })
        await prisma.visibilityRequirement.create({
            data: {
                visibilityId: (await prisma.event.findUniqueOrThrow({ where: { id: presentation } })).visibilityAdminId,
            },
        })
        const publish = () => eventOperations.setPublished({
            params: { id: interview },
            data: { published: true },
            session: interviewAdministrator,
        })

        const refusal = await publish().catch((error: unknown) => error)
        expect(refusal).toMatchObject(
            refusedWith('Påmeldingen krever plass på en presentasjon som ikke er klar for påmelding.')
        )
        // The page reads the problems as publishing judges them, and gives them only to those who may publish.
        const problemsFor = (session: AnySession) => eventOperations.readPublishProblems({
            params: { id: interview },
            session,
        })
        expect(await problemsFor(interviewAdministrator))
            .toEqual(['Påmeldingen krever plass på en presentasjon som ikke er klar for påmelding.'])
        expect(JSON.stringify(refusal)).not.toContain('Skjult publisering')

        // Published, and still unseen: seen only by those who may register, through a quota that lets in no one.
        await prisma.event.update({ where: { id: presentation }, data: { published: true, canBeViewedBy: 'CAN_REGISTER' } })
        const [quota] = await prisma.eventQuota.findMany({ where: { variant: { eventId: presentation } } })
        await prisma.visibilityRequirement.create({ data: { visibilityId: quota.visibilityId } })
        await prisma.eventQuota.updateMany({ where: { variant: { eventId: presentation } }, data: { places: 0 } })
        await expect(publish()).rejects.toMatchObject(
            refusedWith('Påmeldingen krever plass på en presentasjon som ikke er klar for påmelding.')
        )
        await prisma.eventQuota.updateMany({ where: { variant: { eventId: presentation } }, data: { places: 2 } })
        expect(await problemsFor(interviewAdministrator)).toEqual([])
        await publish()
        await expect(problemsFor(sessionOf(users[0]))).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
    })
})

describe('taking an event back to a draft', () => {
    test('waits for a save of it under way', async () => {
        const event = await createEvent('COMPANY_PRESENTATION', 'Tas tilbake under lagring')
        const { visibilityAdminId } = await prisma.event.findUniqueOrThrow({ where: { id: event } })

        const { saving, takingBack } = await prisma.$transaction(async tx => {
            // Stops the save on who administrates the event, before it writes the event itself.
            await tx.$queryRaw`SELECT 1 FROM "Visibility" WHERE "id" = ${visibilityAdminId} FOR UPDATE`
            const save = eventOperations.saveSetup.internalCall({
                params: { id: event },
                data: { name: 'Lagret først', adminRequirements: [...administrators, ...administrators] },
            })
            await queriesWaitForALock(1)
            const answer = eventOperations.setPublished.internalCall({ params: { id: event }, data: { published: false } })
            await queriesWaitForALock(2)
            return { saving: save, takingBack: answer }
        }, { timeout: 20_000 })

        await saving
        expect(await takingBack).toMatchObject({ name: 'Lagret først', published: false })
    })
})

describe('the requirement', () => {
    test('is refused on an event of a kind that links to nothing', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Presentasjon som vil kreve')
        await expect(setRequirement(presentation, { requiresLinkedEventSeat: true })).rejects.toMatchObject(
            refusedWith('Bare et speedintervju kan kreve plass på en bedriftspresentasjon.')
        )
        expect((await prisma.event.findUniqueOrThrow({ where: { id: presentation } })).requiresLinkedEventSeat).toBe(false)
    })

    test('is not given back by the writes', async () => {
        const { interview } = await createLinked('Skrives tilbake')
        const written = [
            await setRequirement(interview, { requiresLinkedEventSeat: true }),
            await eventOperations.updateName.internalCall({
                params: { id: interview },
                data: { name: 'Skrives tilbake, nytt' },
            }),
            await eventOperations.setPublished.internalCall({ params: { id: interview }, data: { published: true } }),
        ]
        for (const event of written) expect(event).not.toHaveProperty('requiresLinkedEventSeat')
    })

    test('is not changed with the name', async () => {
        const { interview } = await createLinked('Endres utenom')
        const named = { name: 'Endres utenom, nytt navn', requiresLinkedEventSeat: false }
        await eventOperations.updateName.internalCall({
            params: { id: interview },
            data: named,
        })
        expect((await prisma.event.findUniqueOrThrow({ where: { id: interview } })).requiresLinkedEventSeat).toBe(true)
    })

    test('is gone with the presentation, and those who waited for want of a seat are seated and told', async () => {
        const { presentation, interview } = await createLinked('Slettet presentasjon', { places: 1 })
        const [holder, waiting] = users
        await seat(presentation, holder)
        await register(interview, holder)
        const waitingSeat = await seat(presentation, waiting)
        await register(interview, waiting)
        await removeAsAdmin(waitingSeat.id)
        await prisma.eventQuota.updateMany({ where: { variant: { eventId: interview } }, data: { places: 2 } })
        notifySpy.mockClear()

        await eventOperations.destroy.internalCall({ params: { id: presentation } })

        expect(await registrationOf(interview, waiting)).toMatchObject({ state: 'IN_QUOTA' })
        expect(JSON.stringify(notifySpy.mock.calls)).toContain('rykket opp')
    })
})

describe('the locks of a speed interview and its presentation', () => {
    const delay = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds))
    const deadlocked = (results: PromiseSettledResult<unknown>[]) => results.filter(result => (
        result.status === 'rejected' && result.reason instanceof Smorekopp && result.reason.errorCode === 'SERVER ERROR'
    ))
    const variantsOf = (eventId: number) => prisma.eventVariant.findMany({ where: { eventId }, include: { quotas: true } })

    /** Saves the variants of the event as they are, under a new name, as the setup form does. */
    async function saveAsItIs(eventId: number, name: string) {
        const variants = await variantsOf(eventId)
        return await eventOperations.saveSetup.internalCall({
            params: { id: eventId },
            data: {
                name,
                variants: variants.map(variant => ({
                    id: variant.id,
                    name: variant.name,
                    ...period,
                    quotas: variant.quotas.map(quota => ({
                        id: quota.id,
                        name: quota.name,
                        places: quota.places,
                        visibilityRequirements: [],
                    })),
                })),
            },
        })
    }

    /**
     * A speed interview with one place, its holder, and two who wait and hold a seat, so that fixing
     * its places takes the presentation's lock.
     */
    async function withWaiting(name: string) {
        const linked = await createLinked(name, { places: 1 })
        await prisma.eventQuota.updateMany({ where: { variant: { eventId: linked.presentation } }, data: { places: 3 } })
        for (const user of users.slice(0, 3)) {
            await seat(linked.presentation, user)
            await register(linked.interview, user)
        }
        return linked
    }

    test('let a save of the speed interview and the deletion of its presentation both through', async () => {
        const rename = eventNotificationOperations.internal.renameChannels
        const renameOriginal = rename.internalCall.bind(rename)
        for (let round = 0; round < 4; round++) {
            const { presentation, interview } = await withWaiting(`Slettes under lagring ${round}`)
            const saveReached = signal()
            // Started outside the save, so that it runs in a transaction of its own.
            const destroying = saveReached.given.then(() => destroy(presentation))
            const renameSpy = jest.spyOn(rename, 'internalCall').mockImplementation(async (...args) => {
                saveReached.give()
                await delay(300)
                return await renameOriginal(...args)
            })
            const results = await Promise.allSettled([saveAsItIs(interview, `Lagres under sletting ${round}`), destroying])
            renameSpy.mockRestore()

            expect(results.map(result => result.status)).toEqual(['fulfilled', 'fulfilled'])
            expect(await linkedOfInterview(interview)).toBeNull()
        }
    }, 30_000)

    test('let a save of the speed interview and the deletion of its presentation through at once, many rounds', async () => {
        for (let round = 0; round < 10; round++) {
            const { presentation, interview } = await withWaiting(`Samtidig sletting ${round}`)
            const results = await Promise.allSettled([
                delay(round % 3).then(() => saveAsItIs(interview, `Samtidig lagret ${round}`)),
                delay((round + 1) % 3).then(() => destroy(presentation)),
            ])
            expect(deadlocked(results)).toEqual([])
            expect(results.map(result => result.status)).toEqual(['fulfilled', 'fulfilled'])
        }
    }, 30_000)

    test('let a save of each event through at once, many rounds', async () => {
        const { presentation, interview } = await withWaiting('Begge lagres')
        for (let round = 0; round < 15; round++) {
            const results = await Promise.allSettled([
                delay(round % 3).then(() => saveAsItIs(interview, `Intervju lagret ${round}`)),
                delay((round + 1) % 3).then(() => saveAsItIs(presentation, `Presentasjon lagret ${round}`)),
            ])
            expect(deadlocked(results)).toEqual([])
            expect(results.map(result => result.status)).toEqual(['fulfilled', 'fulfilled'])
        }
    })

    test('keep their order when a presentation is asked to link to its speed interview, which is refused', async () => {
        const { presentation, interview } = await createLinked('Koblet baklengs')

        await prisma.$transaction(async tx => {
            await lockEvent(tx, interview)
            await expect(setRequirement(presentation, { linkedEventId: interview })).rejects.toMatchObject(
                refusedWith('Bare et speedintervju kobles til en bedriftspresentasjon.')
            )
        })
    })

    test('let the speed interview be published beside changes to both events, many rounds', async () => {
        const { presentation, interview } = await withWaiting('Publiseres mens begge endres')
        const setPublished = (id: number, published: boolean) => (
            eventOperations.setPublished.internalCall({ params: { id }, data: { published } })
        )
        for (let round = 0; round < 15; round++) {
            await setPublished(presentation, true)
            await setPublished(interview, false)
            const [publishing, ...others] = await Promise.allSettled([
                delay(round % 3).then(() => setPublished(interview, true)).catch((error: unknown) => error),
                delay((round + 1) % 3).then(() => setPublished(presentation, false)),
                delay((round + 2) % 3).then(() => saveAsItIs(presentation, `Presentasjon endret ${round}`)),
                delay(round % 2).then(() => saveAsItIs(interview, `Intervju endret ${round}`)),
            ])
            expect(others.map(result => result.status)).toEqual(['fulfilled', 'fulfilled', 'fulfilled'])
            expect([
                expect.objectContaining({ published: true }),
                expect.objectContaining(
                    refusedWith('Påmeldingen krever plass på bedriftspresentasjonen, som ikke er publisert.')
                ),
            ]).toContainEqual(publishing.status === 'fulfilled' && publishing.value)
        }
    }, 30_000)

    test('let one leave the presentation while another registers for the speed interview, many rounds', async () => {
        const { presentation, interview } = await createLinked('Forlater og melder på')
        const [leaving, registering] = users
        for (let round = 0; round < 15; round++) {
            const leavingSeat = await seat(presentation, leaving)
            await seat(presentation, registering)
            const results = await Promise.allSettled([
                delay(round % 3).then(() => eventRegistrationOperations.destroy({
                    params: { registrationId: leavingSeat.id },
                    session: sessionOf(leaving),
                })),
                delay((round + 1) % 3).then(() => register(interview, registering)),
            ])
            expect(deadlocked(results)).toEqual([])
            expect(results.map(result => result.status)).toEqual(['fulfilled', 'fulfilled'])
            await removeAsAdmin(await idOfRegistration(interview, registering))
            await removeAsAdmin(await idOfRegistration(presentation, registering))
        }
    })

    test('let a link be made to a presentation being deleted, or refuse one of them, many rounds', async () => {
        for (let round = 0; round < 10; round++) {
            const presentation = await createEvent('COMPANY_PRESENTATION', `Kobles mens den slettes ${round}`)
            const interview = await createEvent('SPEED_INTERVIEW', `Kobler til en som slettes ${round}`)
            const results = await Promise.allSettled([
                delay(round % 3).then(() => setRequirement(interview, {
                    linkedEventId: presentation,
                    requiresLinkedEventSeat: true,
                })),
                delay((round + 1) % 3).then(() => destroy(presentation)),
            ])
            expect(deadlocked(results)).toEqual([])
            expect(results.some(result => result.status === 'fulfilled')).toBe(true)
            expect(await linkedOfInterview(interview)).toBe(
                await prisma.event.count({ where: { id: presentation } }) > 0 ? presentation : null
            )
        }
    })
})

describe('a presentation being deleted', () => {
    test('makes a link to it wait for its lock, and then refuses it', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Slettes før koblingen')
        const interview = await createEvent('SPEED_INTERVIEW', 'Kobles etter slettingen')

        const { destroying, linking } = await whileLocked(presentation, async () => {
            const destruction = settled(destroy(presentation))
            await queriesWaitForALock(1)
            const link = settled(setRequirement(interview, { linkedEventId: presentation }))
            await queriesWaitForALock(2)
            return { destroying: destruction, linking: link }
        })

        expect((await destroying).ok).toBe(true)
        expect((await linking).ok).toBe(false)
        expect(await linkedOfInterview(interview)).toBeNull()
    })

    test('is refused when a speed interview was linked to it since it let go of its own', async () => {
        const presentation = await createEvent('COMPANY_PRESENTATION', 'Koblet mens den slettes')
        const interview = await createEvent('SPEED_INTERVIEW', 'Koblet inn i slettingen')

        const { destroying } = await whileLocked(presentation, async () => {
            const destruction = settled(destroy(presentation))
            await queriesWaitForALock(1)
            // As a link saved before the deletion took the lock, which the lock held here lines up.
            await prisma.event.update({ where: { id: interview }, data: { linkedEventId: presentation } })
            return { destroying: destruction }
        })

        const destroyed = await destroying
        expect(destroyed.ok).toBe(false)
        expect(destroyed.ok ? null : destroyed.error).toMatchObject(
            refusedWith('Et speedintervju ble koblet til bedriftspresentasjonen i det samme. Prøv igjen.')
        )
        expect(await linkedOfInterview(interview)).toBe(presentation)
    })
})

/** Something to wait for until it is given. */
function signal() {
    let give = () => {}
    const given = new Promise<void>(resolve => {
        give = resolve
    })
    return { given, give: () => give() }
}

/** What makes a variant slotted, with as many slots as it has places. */
function slotsFor(places: number) {
    return {
        registrationType: 'SLOTTED' as const,
        ...slotScheduleSetupOf({
            start: time.eventStart,
            slotMinutes: 10,
            breakMinutes: 5,
            totalMinutes: 15 * places - 5,
            longBreakEveryMinutes: null,
            longBreakMinutes: null,
        }),
    }
}

/** Has the events take payment into an account they share, and gives its id. */
async function takePaymentInto(eventIds: number[]) {
    const { groupId } = await prisma.manualGroup.findFirstOrThrow({ where: { shortName: 'seat-admins' } })
    const { id } = await ledgerAccountOperations.create.internalCall({ data: { name: 'Felles konto', groupIds: [groupId] } })
    await prisma.event.updateMany({ where: { id: { in: eventIds } }, data: { ledgerAccountId: id } })
    await prisma.eventVariant.updateMany({
        where: { eventId: { in: eventIds } },
        data: {
            takesPayment: true,
            price: PRICE,
            paymentStart: period.registrationStart,
            paymentEnd: period.registrationEnd,
        },
    })
    return id
}

async function payFor(eventId: number, user: UserFiltered) {
    const account = await ledgerAccountOperations.read.internalCall({ params: { userId: user.id } })
    await ledgerMovementOperations.createDeposit.internalCall({
        params: { ledgerAccountId: account.id },
        data: { provider: 'MANUAL', funds: PRICE, manualFees: 0 },
    })
    await eventRegistrationOperations.createPayment.internalCall({
        params: { userId: user.id, paidById: user.id, eventId, amountFromBalance: PRICE },
        data: {},
    })
}
