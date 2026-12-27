import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { stripe } from '@/lib/stripe'
import { prisma } from '@/prisma-pn-client-instance'
import { eventDotRules } from '@/services/events/dotRules'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { eventQuotaOperations } from '@/services/events/quotas/operations'
import { eventVariantOperations } from '@/services/events/variants/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { userOperations } from '@/services/users/operations'
import { activeMembersOf } from 'tests/utils'
import { queriesWaitForALock, settled, whileLocked } from 'tests/eventLock'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { MembershipFiltered } from '@/services/groups/types'
import type { EventKind } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

const HOUR = 60 * 60 * 1000

let currentOrder: number
/** The group whose active members may register - the regular level of every test event. */
let membersGroupId: number
/** The group whose members, on top of being members, organise every test event. */
let organisersGroupId: number
/** Gives the dots in the tests. */
let accuser: UserFiltered

async function createManualGroup(shortName: string) {
    const group = await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order: currentOrder,
            manualGroup: { create: { name: shortName, shortName } },
        },
    })
    return group.id
}

/**
 * A user who is an active member of the members group, unless told otherwise. Promotion from the
 * waiting list reads memberships from the database, so the session alone is not enough there.
 */
async function createTestUser(username: string, { member = true } = {}) {
    const user = await userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
    if (member) {
        await prisma.membership.create({
            data: { userId: user.id, groupId: membersGroupId, admin: false, active: true, order: currentOrder },
        })
    }
    return user
}

function sessionOf(user: UserFiltered, groupIds: number[] = [membersGroupId]) {
    const memberships: MembershipFiltered[] = groupIds.map(groupId => ({
        groupId,
        order: currentOrder,
        active: true,
        admin: false,
    }))
    return Session.fromJsObject({ user, permissions: [], memberships })
}

const organiserSessionOf = (user: UserFiltered) => sessionOf(user, [membersGroupId, organisersGroupId])

async function createEvent({
    kind = 'ORDINARY',
    places,
    waitingList,
    bindingRegistration = false,
    requiresPhoneNumber = false,
    registrationStart = new Date(Date.now() - HOUR),
    registrationEnd = new Date(Date.now() + 24 * HOUR),
}: {
    kind?: EventKind,
    places: number,
    waitingList: boolean,
    bindingRegistration?: boolean,
    requiresPhoneNumber?: boolean,
    registrationStart?: Date,
    registrationEnd?: Date,
}) {
    const event = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind,
            name: 'Testarrangement',
            location: 'Lophtet',
            eventStart: new Date(Date.now() + 7 * 24 * HOUR),
            eventEnd: new Date(Date.now() + 7 * 24 * HOUR + 2 * HOUR),
            canBeViewedBy: 'ALL',
            takesRegistration: true,
            places,
            waitingList,
            bindingRegistration,
            requiresPhoneNumber,
            registrationStart,
            registrationEnd,
            tagIds: [],
            quotaVisibilityRequirements: [
                { conditions: [activeMembersOf(membersGroupId)] },
            ],
            visibilityAdminRequirements: [
                { conditions: [activeMembersOf(membersGroupId)] },
                { conditions: [activeMembersOf(organisersGroupId)] },
            ],
        },
    })
    // Only administrators may register for a draft, and these tests register ordinary members.
    await eventOperations.setPublished.internalCall({ params: { id: event.id }, data: { published: true } })
    return event.id
}

const register = (user: UserFiltered, eventId: number, session = sessionOf(user)) =>
    eventRegistrationOperations.create({
        params: { userId: user.id, eventId },
        session,
    })

const registerAsAdmin = (user: UserFiltered, eventId: number, session: ReturnType<typeof sessionOf>) =>
    eventRegistrationOperations.createAsAdmin({
        params: { eventId },
        data: { userId: user.id },
        session,
    })

const unregister = (registrationId: number, session: ReturnType<typeof sessionOf>) =>
    eventRegistrationOperations.destroy({
        params: { registrationId },
        session,
    })

const unregisterAsAdmin = (registrationId: number, session: ReturnType<typeof sessionOf>) =>
    eventRegistrationOperations.destroyAsAdmin({
        params: { registrationId },
        session,
    })

const updateNotes = (registrationId: number, note: string, session: ReturnType<typeof sessionOf>) =>
    eventRegistrationOperations.updateNotes({
        params: { registrationId },
        data: { note },
        session,
    })

const readOfUser = (user: UserFiltered, eventId: number) => eventRegistrationOperations.readOfUser.internalCall({
    params: { eventId, userId: user.id },
})

const countRegistrations = (eventId: number, user?: UserFiltered) => prisma.eventRegistration.count({
    where: { OR: [{ quota: { variant: { eventId } } }, { waitingListVariant: { eventId } }], userId: user?.id },
})

/** A committee with a linked ledger account, to host a paid event's payments. */
async function createCommittee(shortName: string) {
    const committee = await prisma.committee.create({
        data: {
            name: shortName,
            shortName,
            group: { create: { groupType: 'COMMITTEE', order: currentOrder } },
            committeeArticle: { create: { name: shortName, coverImage: { create: {} } } },
            paragraph: { create: {} },
        },
    })
    const ledgerAccount = await prisma.ledgerAccount.create({
        data: { type: 'GROUP', name: shortName, groups: { create: { groupId: committee.groupId } } },
    })
    return { committeeId: committee.id, ledgerAccountId: ledgerAccount.id }
}

/** A paid event, open for registration and payment right now, hosted by a committee. */
async function createPaidEvent({ committeeId, ledgerAccountId }: { committeeId: number, ledgerAccountId: number }) {
    const event = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Betalt testarrangement',
            location: 'Lophtet',
            eventStart: new Date(Date.now() + 7 * 24 * HOUR),
            eventEnd: new Date(Date.now() + 7 * 24 * HOUR + 2 * HOUR),
            canBeViewedBy: 'ALL',
            hostedByCommitteeId: committeeId,
            takesRegistration: true,
            places: 10,
            waitingList: false,
            registrationStart: new Date(Date.now() - HOUR),
            registrationEnd: new Date(Date.now() + 24 * HOUR),
            takesPayment: true,
            price: 50,
            paymentStart: new Date(Date.now() - HOUR),
            paymentEnd: new Date(Date.now() + 24 * HOUR),
            tagIds: [],
            quotaVisibilityRequirements: [{ conditions: [activeMembersOf(membersGroupId)] }],
            visibilityAdminRequirements: [{ conditions: [activeMembersOf(membersGroupId)] }],
        },
    })
    await eventOperations.connectToLedgerAccount.internalCall({
        params: { id: event.id },
        data: { ledgerAccountId },
    })
    await eventOperations.setPublished.internalCall({ params: { id: event.id }, data: { published: true } })
    return event.id
}

beforeAll(async () => {
    currentOrder = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
    membersGroupId = await createManualGroup('registration-members')
    organisersGroupId = await createManualGroup('registration-organisers')
    accuser = await createTestUser('registrationaccuser')
})

describe('registering for an event', () => {
    test('registrations within the places of the event take a place', async () => {
        const eventId = await createEvent({ places: 2, waitingList: true })
        const user = await createTestUser('registerplaceone')

        const registration = await register(user, eventId)

        expect(registration.state).toBe('IN_QUOTA')
        expect(await readOfUser(user, eventId)).toMatchObject({ id: registration.id, state: 'IN_QUOTA' })
    })

    test('once every place is taken, registrations queue on the waiting list', async () => {
        const eventId = await createEvent({ places: 1, waitingList: true })
        const first = await createTestUser('registerqueueone')
        const second = await createTestUser('registerqueuetwo')

        expect((await register(first, eventId)).state).toBe('IN_QUOTA')
        expect((await register(second, eventId)).state).toBe('WAITING_LIST')

        expect(await readOfUser(first, eventId)).toMatchObject({ state: 'IN_QUOTA' })
        expect(await readOfUser(second, eventId)).toMatchObject({ state: 'WAITING_LIST' })
    })

    test('an event without a waiting list refuses registrations once full', async () => {
        const eventId = await createEvent({ places: 1, waitingList: false })
        const first = await createTestUser('registerfullone')
        const second = await createTestUser('registerfulltwo')

        await register(first, eventId)

        await expect(register(second, eventId)).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await countRegistrations(eventId)).toBe(1)
        expect(await readOfUser(second, eventId)).toBeNull()
    })

    test('a user cannot register twice', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const user = await createTestUser('registertwice')

        await register(user, eventId)

        await expect(register(user, eventId)).rejects.toThrow(new Smorekopp('DUPLICATE'))
        expect(await countRegistrations(eventId, user)).toBe(1)
    })

    test('a user cannot register someone else', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const user = await createTestUser('registerother')
        const other = await createTestUser('registerotherby')

        await expect(register(user, eventId, sessionOf(other))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(register(user, eventId, Session.empty())).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(await countRegistrations(eventId)).toBe(0)
    })

    test('a user outside the regular level of the event cannot register', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const outsider = await createTestUser('registeroutsider')

        await expect(register(outsider, eventId, sessionOf(outsider, [])))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await countRegistrations(eventId)).toBe(0)
    })

    test('a user who passes only the quota of another variant cannot register for this one', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const passed = await prisma.eventVariant.findFirstOrThrow({ where: { eventId } })
        const organisersOnly = await eventVariantOperations.internal.create.internalCall({
            params: { eventId },
            data: {
                name: 'Arrangører',
                registrationStart: new Date(Date.now() - HOUR),
                registrationEnd: new Date(Date.now() + 24 * HOUR),
            },
        })
        await eventQuotaOperations.internal.create.internalCall({
            params: { variantId: organisersOnly.id },
            data: {
                name: 'Arrangører',
                places: 5,
                visibilityRequirements: [{ conditions: [activeMembersOf(organisersGroupId)] }],
            },
        })
        const user = await createTestUser('registerothervariant')
        const registerFor = (variantId: number) => eventRegistrationOperations.create({
            params: { userId: user.id, eventId, variantId },
            session: sessionOf(user),
        })

        await expect(registerFor(organisersOnly.id)).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await countRegistrations(eventId)).toBe(0)
        expect((await registerFor(passed.id)).state).toBe('IN_QUOTA')
    })

    test('registration is closed before it opens and after it has ended', async () => {
        const notOpenYet = await createEvent({
            places: 5,
            waitingList: true,
            registrationStart: new Date(Date.now() + HOUR),
            registrationEnd: new Date(Date.now() + 2 * HOUR),
        })
        const ended = await createEvent({
            places: 5,
            waitingList: true,
            registrationStart: new Date(Date.now() - 2 * HOUR),
            registrationEnd: new Date(Date.now() - HOUR),
        })
        const user = await createTestUser('registerclosed')

        await expect(register(user, notOpenYet)).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        await expect(register(user, ended)).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await countRegistrations(notOpenYet)).toBe(0)
        expect(await countRegistrations(ended)).toBe(0)
    })

    test('an organiser of the event may register someone outside the registration period', async () => {
        const eventId = await createEvent({
            places: 5,
            waitingList: true,
            registrationStart: new Date(Date.now() - 2 * HOUR),
            registrationEnd: new Date(Date.now() - HOUR),
        })
        const user = await createTestUser('registerbyorganiser')
        const organiser = await createTestUser('registerorganiser')

        // Only as an administrator: the ordinary registration holds organisers to the period too.
        await expect(register(user, eventId, organiserSessionOf(organiser)))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(register(organiser, eventId, organiserSessionOf(organiser)))
            .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        await registerAsAdmin(user, eventId, organiserSessionOf(organiser))

        expect(await countRegistrations(eventId, user)).toBe(1)
    })

    test('registering as an administrator takes the admin level of the event', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const user = await createTestUser('registerasadminuser')
        const member = await createTestUser('registerasadminmember')

        await expect(registerAsAdmin(user, eventId, sessionOf(member))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await countRegistrations(eventId, user)).toBe(0)
    })
})

describe('dots when registering', () => {
    const giveDots = (user: UserFiltered, value: number) => prisma.dot.create({
        data: { userId: user.id, accuserId: accuser.id, value, reason: 'Møtte ikke opp' },
    })
    let steps: { restore: () => void }

    beforeEach(() => {
        steps = jest.replaceProperty(eventDotRules, 'atRegistration', [
            { activeDots: 2, punishment: { type: 'timeout', punishmentMinutes: 10 } },
            { activeDots: 5, punishment: { type: 'ban' } },
        ])
    })

    afterEach(() => steps.restore())

    test('a user with the dots of a ban may not register at all', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const user = await createTestUser('registerbanned')
        await giveDots(user, 5)

        await expect(register(user, eventId)).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await countRegistrations(eventId)).toBe(0)
    })

    test('a user with the dots of a timeout must wait its minutes past the registration start', async () => {
        const justOpened = await createEvent({
            places: 5,
            waitingList: true,
            registrationStart: new Date(Date.now() - 60 * 1000),
        })
        const openedAnHourAgo = await createEvent({ places: 5, waitingList: true })
        const user = await createTestUser('registertimeout')
        await giveDots(user, 2)

        await expect(register(user, justOpened)).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await countRegistrations(justOpened)).toBe(0)

        await register(user, openedAnHourAgo)
        expect(await countRegistrations(openedAnHourAgo, user)).toBe(1)
    })
})

describe('unregistering from an event', () => {
    test('when someone with a place unregisters, the first on the waiting list takes it', async () => {
        const eventId = await createEvent({ places: 1, waitingList: true })
        const first = await createTestUser('unregisterpromoteone')
        const second = await createTestUser('unregisterpromotetwo')
        const third = await createTestUser('unregisterpromotethree')

        const firstRegistration = await register(first, eventId)
        await register(second, eventId)
        await register(third, eventId)

        await unregister(firstRegistration.id, sessionOf(first))

        expect(await readOfUser(first, eventId)).toBeNull()
        expect(await readOfUser(second, eventId)).toMatchObject({ state: 'IN_QUOTA' })
        expect(await readOfUser(third, eventId)).toMatchObject({ state: 'WAITING_LIST' })
    })

    test('a freed place skips those on the waiting list who do not pass the quota', async () => {
        const eventId = await createEvent({ places: 1, waitingList: true })
        const first = await createTestUser('unregisterskipone')
        const outsider = await createTestUser('unregisterskipoutsider', { member: false })
        const third = await createTestUser('unregisterskipthree')
        const organiser = await createTestUser('unregisterskiporganiser')

        const firstRegistration = await register(first, eventId)
        // An administrator may queue someone the quota is not open to; the place is never theirs.
        await registerAsAdmin(outsider, eventId, organiserSessionOf(organiser))
        await register(third, eventId)

        await unregister(firstRegistration.id, sessionOf(first))

        expect(await readOfUser(outsider, eventId)).toMatchObject({ state: 'WAITING_LIST' })
        expect(await readOfUser(third, eventId)).toMatchObject({ state: 'IN_QUOTA' })
    })

    test('leaving the waiting list leaves the places as they are', async () => {
        const eventId = await createEvent({ places: 1, waitingList: true })
        const first = await createTestUser('unregisterwaitingone')
        const second = await createTestUser('unregisterwaitingtwo')
        const third = await createTestUser('unregisterwaitingthree')

        await register(first, eventId)
        const secondRegistration = await register(second, eventId)
        await register(third, eventId)

        await unregister(secondRegistration.id, sessionOf(second))

        expect(await readOfUser(first, eventId)).toMatchObject({ state: 'IN_QUOTA' })
        expect(await readOfUser(second, eventId)).toBeNull()
        expect(await readOfUser(third, eventId)).toMatchObject({ state: 'WAITING_LIST' })
    })

    test('a user cannot unregister someone else', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const user = await createTestUser('unregisterother')
        const other = await createTestUser('unregisterotherby')

        const registration = await register(user, eventId)

        await expect(unregister(registration.id, sessionOf(other))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await countRegistrations(eventId, user)).toBe(1)
    })

    test('a user cannot unregister after the registration has ended, but an organiser can', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const user = await createTestUser('unregisterlate')
        const organiser = await createTestUser('unregisterlateorganiser')

        const registration = await register(user, eventId)
        await prisma.eventVariant.updateMany({
            where: { eventId },
            data: { registrationEnd: new Date(Date.now() - 60 * 1000) },
        })

        await expect(unregister(registration.id, sessionOf(user))).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await countRegistrations(eventId, user)).toBe(1)

        // Only as an administrator: the ordinary unregistration is of your own registration.
        await expect(unregister(registration.id, organiserSessionOf(organiser)))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await unregisterAsAdmin(registration.id, organiserSessionOf(organiser))
        expect(await countRegistrations(eventId, user)).toBe(0)
    })

    test('unregistering as an administrator takes the admin level of the event', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const user = await createTestUser('unregisterasadminuser')
        const member = await createTestUser('unregisterasadminmember')

        const registration = await register(user, eventId)

        await expect(unregisterAsAdmin(registration.id, sessionOf(member)))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await countRegistrations(eventId, user)).toBe(1)
    })
})

describe('the registration of a user and its note', () => {
    const othersRefusal = "Du trenger tillatelse 'EVENT_ADMIN' for å få tilgang"
        + ' eller Du har ikke tilgang til denne ressursen'

    test('are the registrant\'s, and refused to another user', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const user = await createTestUser('notesowner')
        const other = await createTestUser('notesother')
        const registration = await register(user, eventId)
        const refusal = {
            errorCode: 'UNAUTHORIZED',
            errors: [{ message: `${othersRefusal} eller ${othersRefusal}` }],
        }

        await expect(eventRegistrationOperations.readOfUser({
            params: { eventId, userId: user.id },
            session: sessionOf(other),
        })).rejects.toMatchObject(refusal)
        await expect(updateNotes(registration.id, 'Vegetar', sessionOf(other))).rejects.toMatchObject(refusal)

        await updateNotes(registration.id, 'Vegetar', sessionOf(user))
        expect(await eventRegistrationOperations.readOfUser({
            params: { eventId, userId: user.id },
            session: sessionOf(user),
        })).toMatchObject({ note: 'Vegetar' })
    })

    test('of a guest is refused to everyone but those who administrate the event', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const other = await createTestUser('notesguestother')
        const organiser = await createTestUser('notesguestorganiser')
        const guest = await eventRegistrationOperations.createGuest.internalCall({
            params: { eventId },
            data: { name: 'Gjest Gjestesen', note: '' },
        })

        await expect(updateNotes(guest.id, 'Vegetar', sessionOf(other)))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED', errors: [{ message: othersRefusal }] })
        await expect(updateNotes(guest.id, 'Vegetar', Session.empty()))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED', errors: [{ message: othersRefusal }] })

        await updateNotes(guest.id, 'Vegetar', organiserSessionOf(organiser))
        expect(await prisma.eventRegistration.findUniqueOrThrow({ where: { id: guest.id } }))
            .toMatchObject({ note: 'Vegetar' })
    })
})

describe('an event that requires a phone number', () => {
    const refusal = {
        errorCode: 'BAD PARAMETERS',
        errors: [{ message: 'Du må legge inn mobilnummeret ditt på profilen din for å melde deg på dette arrangementet.' }],
    }
    const setMobile = (user: UserFiltered, mobile: string) => userOperations.updateProfile.internalCall({
        params: { username: user.username },
        data: { mobile },
    })

    test('refuses a user who has none, and lets them in once they have given it, on the waiting list too', async () => {
        const eventId = await createEvent({ places: 1, waitingList: true, requiresPhoneNumber: true })
        const first = await createTestUser('phonerequiredone')
        const second = await createTestUser('phonerequiredtwo')

        await expect(register(first, eventId)).rejects.toMatchObject(refusal)
        await setMobile(first, '+4712345678')
        expect((await register(first, eventId)).state).toBe('IN_QUOTA')

        await expect(register(second, eventId)).rejects.toMatchObject(refusal)
        await setMobile(second, '87654321')
        expect((await register(second, eventId)).state).toBe('WAITING_LIST')
    })

    test('lets an administrator register a user who has none, and a guest', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true, requiresPhoneNumber: true })
        const user = await createTestUser('phonerequiredbyadmin')
        const organiser = await createTestUser('phonerequiredorganiser')

        expect((await registerAsAdmin(user, eventId, organiserSessionOf(organiser))).state).toBe('IN_QUOTA')
        expect(await eventRegistrationOperations.createGuest({
            params: { eventId },
            data: { name: 'Gjest', note: '' },
            session: organiserSessionOf(organiser),
        })).toMatchObject({ state: 'IN_QUOTA' })
    })

    test('lets one who waited before it did have the place that is freed', async () => {
        const eventId = await createEvent({ places: 1, waitingList: true })
        const first = await createTestUser('phonerequiredbefore')
        const second = await createTestUser('phonerequiredwaiting')
        const seated = await register(first, eventId)
        await register(second, eventId)

        await eventOperations.saveSetup.internalCall({ params: { id: eventId }, data: { requiresPhoneNumber: true } })
        await unregister(seated.id, sessionOf(first))

        expect(await readOfUser(second, eventId)).toMatchObject({ state: 'IN_QUOTA' })
    })
})

describe('binding registration', () => {
    test('a user cannot unregister from a binding registration, but an organiser can remove it', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true, bindingRegistration: true })
        const user = await createTestUser('bindingregistered')
        const organiser = await createTestUser('bindingorganiser')

        const registration = await register(user, eventId)

        await expect(unregister(registration.id, sessionOf(user))).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await countRegistrations(eventId, user)).toBe(1)

        await unregisterAsAdmin(registration.id, organiserSessionOf(organiser))
        expect(await countRegistrations(eventId, user)).toBe(0)
    })

    test('a user on the waiting list leaves it, also after the deadline', async () => {
        const eventId = await createEvent({ places: 1, waitingList: true, bindingRegistration: true })
        const first = await createTestUser('bindingwaitingone')
        const second = await createTestUser('bindingwaitingtwo')

        await register(first, eventId)
        const secondRegistration = await register(second, eventId)
        expect(secondRegistration.state).toBe('WAITING_LIST')

        await unregister(secondRegistration.id, sessionOf(second))
        expect(await countRegistrations(eventId, second)).toBe(0)

        const again = await register(second, eventId)
        await prisma.eventVariant.updateMany({ where: { eventId }, data: { registrationEnd: new Date(Date.now() - 1000) } })
        await unregister(again.id, sessionOf(second))
        expect(await countRegistrations(eventId, second)).toBe(0)
        expect(await readOfUser(first, eventId)).toMatchObject({ state: 'IN_QUOTA' })
    })

    test('one promoted just before they leave the waiting list is refused, and keeps the place', async () => {
        const eventId = await createEvent({ places: 1, waitingList: true, bindingRegistration: true })
        const first = await createTestUser('bindingpromotedone')
        const second = await createTestUser('bindingpromotedtwo')
        const organiser = await createTestUser('bindingpromotedby')
        const seated = await register(first, eventId)
        const waiting = await register(second, eventId)
        expect(waiting.state).toBe('WAITING_LIST')

        const { removing, leaving } = await whileLocked(eventId, async () => {
            const removal = settled(unregisterAsAdmin(seated.id, organiserSessionOf(organiser)))
            await queriesWaitForALock(1)
            const leave = settled(unregister(waiting.id, sessionOf(second)))
            await queriesWaitForALock(2)
            return { removing: removal, leaving: leave }
        })

        expect((await removing).ok).toBe(true)
        expect(await leaving).toMatchObject({ ok: false, error: { errorCode: 'BAD PARAMETERS' } })
        expect(await readOfUser(second, eventId)).toMatchObject({ id: waiting.id, state: 'IN_QUOTA' })
    })

    test('an event cannot have binding registration without registration', async () => {
        await expect(eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'Testarrangement uten påmelding',
                location: 'Lophtet',
                eventStart: new Date(Date.now() + 7 * 24 * HOUR),
                eventEnd: new Date(Date.now() + 7 * 24 * HOUR + 2 * HOUR),
                canBeViewedBy: 'ALL',
                takesRegistration: false,
                waitingList: false,
                bindingRegistration: true,
                tagIds: [],
                visibilityAdminRequirements: [{ conditions: [] }],
            },
        })).rejects.toThrow()
    })
})

/** createPayment's own paymentOperations.create call isn't bypassed, so it re-checks the caller's
 * actual session - LEDGER_USE is needed on top of whatever else lets the call through. */
const payerSessionOf = (user: UserFiltered) => Session.fromJsObject({
    user, permissions: ['LEDGER_USE'], memberships: sessionOf(user).memberships,
})

/** createPayment's authorizer needs the global EVENT_ADMIN, not the event's own admin level. */
const eventAdminSessionOf = (user: UserFiltered) => Session.fromJsObject({
    user, permissions: ['EVENT_ADMIN', 'LEDGER_USE'], memberships: [],
})

describe('paying for an event, replacing an admin-parked attempt', () => {
    let intentCount = 0

    beforeEach(() => {
        jest.spyOn(stripe.paymentIntents, 'create').mockImplementation(() => {
            intentCount += 1
            return Promise.resolve({ id: `pi_test_${intentCount}`, client_secret: `pi_test_${intentCount}_secret` } as never)
        })
        jest.spyOn(stripe.paymentIntents, 'cancel').mockResolvedValue({} as never)
        jest.spyOn(stripe.customers, 'create').mockImplementation(() => Promise.resolve(
            { id: `cus_test_${intentCount}` } as never
        ))
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    test('the registrant may replace an attempt an admin started on their behalf immediately', async () => {
        const committee = await createCommittee('payment-committee')
        const eventId = await createPaidEvent(committee)
        const registrant = await createTestUser('paymentregistrant')
        const admin = await createTestUser('paymentregistrantadmin')
        const registration = await register(registrant, eventId)

        // The admin parks an attempt on the registrant's behalf - this is exactly the shape that
        // used to block the registrant themselves for up to 30 minutes.
        const { payment: adminAttempt } = await eventRegistrationOperations.createPayment({
            params: { userId: registrant.id, paidById: admin.id, eventId, amountFromBalance: 0 },
            data: { provider: 'STRIPE' },
            session: eventAdminSessionOf(admin),
        })

        // The registrant themselves, calling right away (no 30-minute wait), replaces it instead
        // of being told a payment is already under way.
        await expect(eventRegistrationOperations.createPayment({
            params: { userId: registrant.id, paidById: registrant.id, eventId, amountFromBalance: 0 },
            data: { provider: 'STRIPE' },
            session: payerSessionOf(registrant),
        })).resolves.toBeDefined()

        const liveAttempts = await prisma.ledgerTransaction.findMany({
            where: { eventRegistrationId: registration.id, state: { in: ['PENDING', 'SUCCEEDED'] } },
        })
        expect(liveAttempts).toHaveLength(1)
        expect(liveAttempts[0].paymentId).not.toBe(adminAttempt?.id)
    })

    test('someone other than the registrant has to wait for the pending attempt to be canceled', async () => {
        const committee = await createCommittee('payment-committee-2')
        const eventId = await createPaidEvent(committee)
        const registrant = await createTestUser('paymentregistrant2')
        const admin = await createTestUser('paymentregistrantadmin2')
        await register(registrant, eventId)

        await eventRegistrationOperations.createPayment({
            params: { userId: registrant.id, paidById: registrant.id, eventId, amountFromBalance: 0 },
            data: { provider: 'STRIPE' },
            session: payerSessionOf(registrant),
        })

        await expect(eventRegistrationOperations.createPayment({
            params: { userId: registrant.id, paidById: admin.id, eventId, amountFromBalance: 0 },
            data: { provider: 'STRIPE' },
            session: eventAdminSessionOf(admin),
        })).rejects.toThrow(new Smorekopp('BAD PARAMETERS', 'Denne påmeldingen har allerede en betaling under behandling.'))
    })

    test('an admin cannot pass as the registrant to replace their attempt', async () => {
        const committee = await createCommittee('payment-committee-3')
        const eventId = await createPaidEvent(committee)
        const registrant = await createTestUser('paymentregistrant3')
        const admin = await createTestUser('paymentregistrantadmin3')
        await register(registrant, eventId)

        await expect(eventRegistrationOperations.createPayment({
            params: { userId: registrant.id, paidById: registrant.id, eventId, amountFromBalance: 0 },
            data: { provider: 'STRIPE' },
            session: eventAdminSessionOf(admin),
        })).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
    })
})

/** paymentOperations.create's own MANUAL branch isn't bypassed either, and MANUAL requires
 * LEDGER_ADMIN on top of LEDGER_USE. */
const manualPayerSessionOf = (user: UserFiltered) => Session.fromJsObject({
    user, permissions: ['LEDGER_USE', 'LEDGER_ADMIN'], memberships: sessionOf(user).memberships,
})

describe('unregistering from a paid event', () => {
    beforeEach(() => {
        jest.spyOn(stripe.paymentIntents, 'create').mockImplementation(() => Promise.resolve(
            { id: 'pi_test_unregister', client_secret: 'pi_test_unregister_secret' } as never
        ))
        jest.spyOn(stripe.paymentIntents, 'cancel').mockResolvedValue({} as never)
        jest.spyOn(stripe.customers, 'create').mockResolvedValue({ id: 'cus_test_unregister' } as never)
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    test('unregistering after a successful payment reverses it', async () => {
        const committee = await createCommittee('payment-reverse-committee')
        const eventId = await createPaidEvent(committee)
        const registrant = await createTestUser('paymentreverseuser')
        const registration = await register(registrant, eventId)

        await eventRegistrationOperations.createPayment({
            params: {
                userId: registrant.id,
                paidById: registrant.id,
                eventId,
                amountFromBalance: 0,
            },
            data: { provider: 'MANUAL', manualFees: 0 },
            session: manualPayerSessionOf(registrant),
        })
        const [paidTransaction] = await prisma.ledgerTransaction.findMany({
            where: { eventRegistrationId: registration.id },
        })
        expect(paidTransaction.state).toBe('SUCCEEDED')

        await unregister(registration.id, sessionOf(registrant))

        expect(await countRegistrations(eventId, registrant)).toBe(0)
        await expect(prisma.ledgerTransaction.findUniqueOrThrow({ where: { id: paidTransaction.id } }))
            .resolves.toMatchObject({ state: 'SUCCEEDED', eventRegistrationId: null })
        await expect(prisma.refund.findUnique({ where: { originalTransactionId: paidTransaction.id } }))
            .resolves.toMatchObject({ type: 'REVERSAL' })

        const registrantAccount = await ledgerAccountOperations.read.internalCall({
            params: { userId: registrant.id },
        })
        expect(await ledgerAccountOperations.calculateBalance.internalCall({
            params: { ledgerAccountId: registrantAccount.id },
        })).toMatchObject({ amount: 50_00 })
        expect(await ledgerAccountOperations.calculateBalance.internalCall({
            params: { ledgerAccountId: committee.ledgerAccountId },
        })).toMatchObject({ amount: 0 })
    })

    test('unregistering while a payment is still processing cancels it instead', async () => {
        const committee = await createCommittee('payment-cancel-committee')
        const eventId = await createPaidEvent(committee)
        const registrant = await createTestUser('paymentcanceluser')
        const registration = await register(registrant, eventId)

        await eventRegistrationOperations.createPayment({
            params: { userId: registrant.id, paidById: registrant.id, eventId, amountFromBalance: 0 },
            data: { provider: 'STRIPE' },
            session: payerSessionOf(registrant),
        })
        const [pendingTransaction] = await prisma.ledgerTransaction.findMany({
            where: { eventRegistrationId: registration.id },
        })
        expect(pendingTransaction.state).toBe('PENDING')

        await unregister(registration.id, sessionOf(registrant))

        expect(stripe.paymentIntents.cancel).toHaveBeenCalled()
        expect(await countRegistrations(eventId, registrant)).toBe(0)
        await expect(prisma.ledgerTransaction.findUniqueOrThrow({ where: { id: pendingTransaction.id } }))
            .resolves.toMatchObject({ state: 'CANCELED', eventRegistrationId: null })
    })

    test('a cancel failure unrelated to the payment already succeeding surfaces as itself', async () => {
        const committee = await createCommittee('payment-cancel-fails-committee')
        const eventId = await createPaidEvent(committee)
        const registrant = await createTestUser('paymentcancelfailsuser')
        const registration = await register(registrant, eventId)

        // Distinct ids, so the two STRIPE payments here don't collide on unique constraints.
        jest.spyOn(stripe.customers, 'create').mockResolvedValue({ id: 'cus_test_unregister_fails' } as never)
        jest.spyOn(stripe.paymentIntents, 'create').mockImplementation(() => Promise.resolve(
            { id: 'pi_test_unregister_fails', client_secret: 'pi_test_unregister_fails_secret' } as never
        ))

        await eventRegistrationOperations.createPayment({
            params: { userId: registrant.id, paidById: registrant.id, eventId, amountFromBalance: 0 },
            data: { provider: 'STRIPE' },
            session: payerSessionOf(registrant),
        })
        const [pendingTransaction] = await prisma.ledgerTransaction.findMany({
            where: { eventRegistrationId: registration.id },
        })
        expect(pendingTransaction.state).toBe('PENDING')

        // Cancel fails for a reason that has nothing to do with the payment having already
        // succeeded (e.g. a Stripe outage) - the intent is still open, not succeeded or canceled.
        jest.spyOn(stripe.paymentIntents, 'cancel').mockRejectedValue(new Error('Stripe is down'))
        jest.spyOn(stripe.paymentIntents, 'retrieve').mockResolvedValue(
            { status: 'requires_payment_method' } as never
        )

        await expect(unregister(registration.id, sessionOf(registrant)))
            .rejects.toThrow(new Smorekopp('SERVER ERROR'))

        expect(await countRegistrations(eventId, registrant)).toBe(1)
        await expect(prisma.ledgerTransaction.findUniqueOrThrow({ where: { id: pendingTransaction.id } }))
            .resolves.toMatchObject({ state: 'PENDING', eventRegistrationId: registration.id })
    })

    test('unregistering is refused when the payment succeeds while it is being canceled', async () => {
        const committee = await createCommittee('payment-cancel-race-committee')
        const eventId = await createPaidEvent(committee)
        const registrant = await createTestUser('paymentcanceluserrace')
        const registration = await register(registrant, eventId)

        jest.spyOn(stripe.customers, 'create').mockResolvedValue({ id: 'cus_test_unregister_race' } as never)
        jest.spyOn(stripe.paymentIntents, 'create').mockImplementation(() => Promise.resolve(
            { id: 'pi_test_unregister_race', client_secret: 'pi_test_unregister_race_secret' } as never
        ))

        await eventRegistrationOperations.createPayment({
            params: { userId: registrant.id, paidById: registrant.id, eventId, amountFromBalance: 0 },
            data: { provider: 'STRIPE' },
            session: payerSessionOf(registrant),
        })
        const [pendingTransaction] = await prisma.ledgerTransaction.findMany({
            where: { eventRegistrationId: registration.id },
        })

        // Stands in for advance() committing the success while the unregistration cancels the attempt.
        jest.spyOn(stripe.paymentIntents, 'cancel').mockImplementation(async () => {
            await prisma.ledgerTransaction.update({ where: { id: pendingTransaction.id }, data: { state: 'SUCCEEDED' } })
            return {} as never
        })

        await expect(unregister(registration.id, sessionOf(registrant)))
            .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))

        expect(await countRegistrations(eventId, registrant)).toBe(1)
    })
})

describe('deleting an event', () => {
    beforeEach(() => {
        jest.spyOn(stripe.paymentIntents, 'create').mockImplementation(() => Promise.resolve(
            { id: 'pi_test_destroy_event', client_secret: 'pi_test_destroy_event_secret' } as never
        ))
        jest.spyOn(stripe.customers, 'create').mockResolvedValue({ id: 'cus_test_destroy_event' } as never)
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    test('an event with registrations can be deleted, taking its registrations with it', async () => {
        const eventId = await createEvent({ places: 5, waitingList: true })
        const user = await createTestUser('destroyeventregistered')
        await register(user, eventId)

        await eventOperations.destroy.internalCall({ params: { id: eventId } })

        expect(await prisma.event.findUnique({ where: { id: eventId } })).toBeNull()
        expect(await countRegistrations(eventId)).toBe(0)
    })

    test('an event with a paid registration cannot be deleted', async () => {
        const eventId = await createPaidEvent(await createCommittee('destroy-paid-committee'))
        const registrant = await createTestUser('destroyeventpaid')
        await register(registrant, eventId)
        await eventRegistrationOperations.createPayment({
            params: {
                userId: registrant.id,
                paidById: registrant.id,
                eventId,
                amountFromBalance: 0,
            },
            data: { provider: 'MANUAL', manualFees: 0 },
            session: manualPayerSessionOf(registrant),
        })

        await expect(eventOperations.destroy.internalCall({ params: { id: eventId } }))
            .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await countRegistrations(eventId, registrant)).toBe(1)
    })

    test('an event with a payment still processing cannot be deleted', async () => {
        const eventId = await createPaidEvent(await createCommittee('destroy-pending-committee'))
        const registrant = await createTestUser('destroyeventpending')
        await register(registrant, eventId)
        await eventRegistrationOperations.createPayment({
            params: { userId: registrant.id, paidById: registrant.id, eventId, amountFromBalance: 0 },
            data: { provider: 'STRIPE' },
            session: payerSessionOf(registrant),
        })

        await expect(eventOperations.destroy.internalCall({ params: { id: eventId } }))
            .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await countRegistrations(eventId, registrant)).toBe(1)
    })
})

describe('the upcoming registrations of a user', () => {
    test('lists the events the user is registered for, and whether they are on the waiting list', async () => {
        const fullEventId = await createEvent({ places: 1, waitingList: true })
        const presentationId = await createEvent({ kind: 'COMPANY_PRESENTATION', places: 5, waitingList: false })
        const other = await createTestUser('upcomingother')
        const user = await createTestUser('upcominguser')

        await register(other, fullEventId)
        await register(user, fullEventId)
        await register(user, presentationId)

        const all = await eventRegistrationOperations.readUpcomingOfUser({
            params: { userId: user.id, kinds: ['ORDINARY', 'COMPANY_PRESENTATION'] },
            session: sessionOf(user),
        })
        expect(all.map(registration => [registration.event.id, registration.onWaitingList])).toEqual(
            expect.arrayContaining([[fullEventId, true], [presentationId, false]])
        )
        expect(all).toHaveLength(2)

        const presentations = await eventRegistrationOperations.readUpcomingOfUser({
            params: { userId: user.id, kinds: ['COMPANY_PRESENTATION'] },
            session: sessionOf(user),
        })
        expect(presentations.map(registration => registration.event.id)).toEqual([presentationId])
    })

    test('a user cannot read the registrations of someone else', async () => {
        const user = await createTestUser('upcomingreader')
        const other = await createTestUser('upcomingtarget')

        await expect(eventRegistrationOperations.readUpcomingOfUser({
            params: { userId: other.id, kinds: ['ORDINARY'] },
            session: sessionOf(user),
        })).rejects.toThrow(Smorekopp)
    })
})
