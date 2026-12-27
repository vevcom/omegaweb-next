import { eventDotRules } from '@/services/events/dotRules'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { userOperations } from '@/services/users/operations'
import { prisma } from '@/prisma-pn-client-instance'
import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { beforeAll, describe, expect, test } from '@jest/globals'

const HOUR = 60 * 60 * 1000
const notEventAdmin = "Du trenger tillatelse 'EVENT_ADMIN' for å få tilgang eller Du har ikke tilgang til denne ressursen"

async function createTestUser(username: string) {
    return userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
}

/** Every registration of an event, holding a place or on its waiting list. */
const registrationsOf = (eventId: number) => ({
    OR: [{ quota: { variant: { eventId } } }, { waitingListVariant: { eventId } }],
})

async function createTestEvent(name: string, places = 10) {
    return eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name,
            location: 'Omegakjelleren',
            eventStart: new Date(Date.now() + HOUR),
            eventEnd: new Date(Date.now() + 2 * HOUR),
            canBeViewedBy: 'ALL',
            takesRegistration: true,
            places,
            registrationStart: new Date(Date.now() - HOUR),
            registrationEnd: new Date(Date.now() + HOUR),
            waitingList: true,
            tagIds: [],
            // No conditions is satisfiable by no one, so only EVENT_ADMIN administrates this event.
            visibilityAdminRequirements: [{ conditions: [] }],
        },
    })
}

describe('taking attendance for an event', () => {
    let doorSession: ReturnType<typeof Session.fromJsObject>
    let doorUserId: number

    beforeAll(async () => {
        const doorUser = await createTestUser('attendancedoorkeeper')
        doorUserId = doorUser.id
        doorSession = Session.fromJsObject({
            memberships: [],
            permissions: ['EVENT_ADMIN'],
            user: doorUser,
        })
    })

    const registerAttendance = (eventId: number, userId: number) =>
        eventRegistrationOperations.registerAttendance({
            params: { eventId, userId, registeredById: doorUserId },
            session: doorSession,
        })

    const setAttendance = (registrationId: number, attended: boolean) =>
        eventRegistrationOperations.setAttendance({
            params: { registrationId, registeredById: doorUserId },
            data: { attended },
            session: doorSession,
        })

    const register = (eventId: number, userId: number) =>
        eventRegistrationOperations.create.internalCall({ params: { eventId, userId } })

    test('a scan marks the one registered as having shown up, and records who scanned them', async () => {
        const event = await createTestEvent('Attendance scan event')
        const user = await createTestUser('attendanceone')
        await register(event.id, user.id)

        const scan = await registerAttendance(event.id, user.id)

        expect(scan.alreadyAttended).toBe(false)
        expect(scan.registration.attendedAt).toBeInstanceOf(Date)
        expect(scan.counts).toEqual({ attended: 1, total: 1, attendedFromWaitingList: 0 })

        const stored = await prisma.eventRegistration.findFirstOrThrow({
            where: { userId: user.id, ...registrationsOf(event.id) },
            select: { attendedAt: true, attendanceRegisteredById: true },
        })
        expect(stored.attendedAt).not.toBeNull()
        expect(stored.attendanceRegisteredById).toBe(doorUserId)
    })

    test('a second scan leaves the first one standing and says so', async () => {
        const event = await createTestEvent('Attendance rescan event')
        const user = await createTestUser('attendancetwo')
        await register(event.id, user.id)

        const first = await registerAttendance(event.id, user.id)
        const second = await registerAttendance(event.id, user.id)

        expect(second.alreadyAttended).toBe(true)
        expect(second.registration.attendedAt).toEqual(first.registration.attendedAt)
        expect(second.counts).toEqual({ attended: 1, total: 1, attendedFromWaitingList: 0 })
    })

    test('of two scans at the same time, only one is the first', async () => {
        const event = await createTestEvent('Attendance concurrent scan event')
        const user = await createTestUser('attendanceconcurrent')
        await register(event.id, user.id)

        const scans = await Promise.all([
            registerAttendance(event.id, user.id),
            registerAttendance(event.id, user.id),
        ])

        expect(scans.filter(scan => !scan.alreadyAttended)).toHaveLength(1)
        expect(scans[0].registration.attendedAt).toEqual(scans[1].registration.attendedAt)
    })

    test('scanning someone who is not registered is turned away, and registers nobody', async () => {
        const event = await createTestEvent('Attendance stranger event')
        const stranger = await createTestUser('attendancethree')

        await expect(registerAttendance(event.id, stranger.id)).rejects.toThrow(Smorekopp)

        expect(await prisma.eventRegistration.count({ where: registrationsOf(event.id) })).toBe(0)
    })

    test('a guest with no Omega-ID is marked by hand, and clearing it drops who marked them', async () => {
        const event = await createTestEvent('Attendance guest event')
        const guest = await eventRegistrationOperations.createGuest.internalCall({
            params: { eventId: event.id },
            data: { name: 'Gjest Gjestesen', note: '' },
        })

        const marked = await setAttendance(guest.id, true)
        expect(marked.attendedAt).toBeInstanceOf(Date)

        const cleared = await setAttendance(guest.id, false)
        expect(cleared.attendedAt).toBeNull()

        const stored = await prisma.eventRegistration.findUniqueOrThrow({
            where: { id: guest.id },
            select: { attendanceRegisteredById: true },
        })
        expect(stored.attendanceRegisteredById).toBeNull()
    })

    test('the button in the registration list marks and clears attendance', async () => {
        const event = await createTestEvent('Attendance button event')
        const user = await createTestUser('attendancebutton')
        const registration = await register(event.id, user.id)

        expect((await setAttendance(registration.id, true)).attendedAt).toBeInstanceOf(Date)
        expect((await setAttendance(registration.id, false)).attendedAt).toBeNull()
    })

    test('marking someone as attended again leaves the scan standing', async () => {
        const event = await createTestEvent('Attendance resave event')
        const user = await createTestUser('attendanceresave')
        const registration = await register(event.id, user.id)

        const scan = await registerAttendance(event.id, user.id)
        const saved = await setAttendance(registration.id, true)

        expect(saved.attendedAt).toEqual(scan.registration.attendedAt)
    })

    test('the tally is against the places of the event, with the waiting list counted apart', async () => {
        const event = await createTestEvent('Attendance counting event', 1)
        const takesThePlace = await createTestUser('attendancefour')
        const onWaitingList = await createTestUser('attendancefive')
        await register(event.id, takesThePlace.id)
        const queued = await register(event.id, onWaitingList.id)

        expect(queued.state).toBe('WAITING_LIST')

        const counts = await eventRegistrationOperations.readAttendanceCounts({
            params: { eventId: event.id },
            session: doorSession,
        })
        expect(counts).toEqual({ attended: 0, total: 1, attendedFromWaitingList: 0 })

        const waitingListScan = await registerAttendance(event.id, onWaitingList.id)
        expect(waitingListScan.counts).toEqual({ attended: 0, total: 1, attendedFromWaitingList: 1 })

        const placeScan = await registerAttendance(event.id, takesThePlace.id)
        expect(placeScan.counts).toEqual({ attended: 1, total: 1, attendedFromWaitingList: 1 })
    })

    test('a session without the admin level of the event may not take attendance', async () => {
        const event = await createTestEvent('Attendance outsider event')
        const user = await createTestUser('attendancesix')
        await register(event.id, user.id)

        const outsider = await createTestUser('attendanceoutsider')
        const outsiderSession = Session.fromJsObject({
            memberships: [],
            permissions: [],
            user: outsider,
        })

        await expect(eventRegistrationOperations.registerAttendance({
            params: { eventId: event.id, userId: user.id, registeredById: outsider.id },
            session: outsiderSession,
        })).rejects.toThrow(Smorekopp)
    })

    test('is refused to a plain member and to a visitor, by scan and by hand', async () => {
        const event = await createTestEvent('Attendance refused event')
        const user = await createTestUser('attendanceeight')
        const registration = await register(event.id, user.id)
        const member = await createTestUser('attendancemember')
        const memberSession = Session.fromJsObject({ memberships: [], permissions: [], user: member })

        const scanAs = (session: typeof memberSession, registeredById: number) =>
            eventRegistrationOperations.registerAttendance({
                params: { eventId: event.id, userId: user.id, registeredById },
                session,
            })
        const markAs = (session: typeof memberSession, registeredById: number) =>
            eventRegistrationOperations.setAttendance({
                params: { registrationId: registration.id, registeredById },
                data: { attended: true },
                session,
            })

        const refusal = { errors: [{ message: notEventAdmin }] }
        await expect(scanAs(memberSession, member.id)).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED', ...refusal })
        await expect(markAs(memberSession, member.id)).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED', ...refusal })
        await expect(scanAs(Session.empty(), member.id)).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        await expect(markAs(Session.empty(), member.id)).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })

        const stored = await prisma.eventRegistration.findUniqueOrThrow({
            where: { id: registration.id },
            select: { attendedAt: true },
        })
        expect(stored.attendedAt).toBeNull()
    })

    test('attendance cannot be recorded as taken by someone other than the one logged in', async () => {
        const event = await createTestEvent('Attendance impersonation event')
        const user = await createTestUser('attendanceseven')
        await register(event.id, user.id)

        await expect(eventRegistrationOperations.registerAttendance({
            params: { eventId: event.id, userId: user.id, registeredById: user.id },
            session: doorSession,
        })).rejects.toThrow(Smorekopp)
    })

    test('attendance cannot be set by hand as taken by someone other than the one logged in', async () => {
        const event = await createTestEvent('Attendance by hand impersonation event')
        const user = await createTestUser('attendancebyhandimpersonated')
        const registration = await register(event.id, user.id)

        await expect(eventRegistrationOperations.setAttendance({
            params: { registrationId: registration.id, registeredById: user.id },
            data: { attended: true },
            session: doorSession,
        })).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })

        const stored = await prisma.eventRegistration.findUniqueOrThrow({
            where: { id: registration.id },
            select: { attendedAt: true },
        })
        expect(stored.attendedAt).toBeNull()
    })
})

describe('giving dots for an event', () => {
    let giverSession: ReturnType<typeof Session.fromJsObject>
    let giverId: number
    let memberSession: ReturnType<typeof Session.fromJsObject>
    let memberId: number

    beforeAll(async () => {
        const giver = await createTestUser('dotgiver')
        giverId = giver.id
        giverSession = Session.fromJsObject({ memberships: [], permissions: ['EVENT_ADMIN'], user: giver })
        const member = await createTestUser('dotmember')
        memberId = member.id
        memberSession = Session.fromJsObject({ memberships: [], permissions: [], user: member })
    })

    const register = (eventId: number, userId: number) =>
        eventRegistrationOperations.create.internalCall({ params: { eventId, userId } })

    const giveDot = (eventId: number, userId: number, session = giverSession, accuserId = giverId) =>
        eventRegistrationOperations.createDot({
            params: { eventId, accuserId, userId },
            data: { value: 2, reason: 'Kom for sent' },
            session,
        })

    const giveDots = (
        eventId: number,
        userIds: number[],
        { value = 1, session = giverSession, accuserId = giverId } = {},
    ) => eventRegistrationOperations.createDotsForNonattendingUsers({
        params: { eventId, accuserId },
        data: { value, reason: 'Møtte ikke opp', userIds },
        session,
    })

    const dotsOf = (userId: number) => prisma.dot.findMany({
        where: { userId },
        select: { value: true, reason: true, accuserId: true },
    })

    test('a dot is given in the name of the giver, with the event named in its reason', async () => {
        const event = await createTestEvent('Dot giving event')
        const user = await createTestUser('dotone')
        await register(event.id, user.id)

        await giveDot(event.id, user.id)

        expect(await dotsOf(user.id)).toEqual([{ value: 2, reason: 'Kom for sent (Dot giving event)', accuserId: giverId }])
    })

    test('a dot is refused for one not registered to the event', async () => {
        const event = await createTestEvent('Dot stranger event')
        const stranger = await createTestUser('dotstranger')

        await expect(giveDot(event.id, stranger.id)).rejects.toMatchObject({
            errorCode: 'DISSALLOWED',
            errors: [{ message: 'Denne brukeren er ikke påmeldt arrangementet.' }],
        })
        expect(await dotsOf(stranger.id)).toEqual([])
    })

    test('a dot is refused to a plain member and to a visitor', async () => {
        const event = await createTestEvent('Dot refused event')
        const user = await createTestUser('dottwo')
        await register(event.id, user.id)

        await expect(giveDot(event.id, user.id, memberSession, memberId)).rejects.toMatchObject({
            errorCode: 'UNAUTHORIZED',
            errors: [{ message: notEventAdmin }],
        })
        await expect(giveDot(event.id, user.id, Session.empty(), memberId))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        expect(await dotsOf(user.id)).toEqual([])
    })

    test('a dot cannot be given in the name of someone other than the one logged in', async () => {
        const event = await createTestEvent('Dot impersonation event')
        const user = await createTestUser('dotthree')
        await register(event.id, user.id)

        await expect(giveDot(event.id, user.id, giverSession, memberId))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        await expect(giveDots(event.id, [user.id], { accuserId: memberId }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        expect(await dotsOf(user.id)).toEqual([])
    })

    test('those who did not show up are given a dot each, with the event named in its reason', async () => {
        const event = await createTestEvent('Dots absentee event')
        const first = await createTestUser('dotabsentone')
        const second = await createTestUser('dotabsenttwo')
        await register(event.id, first.id)
        await register(event.id, second.id)

        expect(await giveDots(event.id, [first.id, second.id], { value: 3 })).toEqual({ count: 2 })

        const given = { value: 3, reason: 'Møtte ikke opp (Dots absentee event)', accuserId: giverId }
        expect(await dotsOf(first.id)).toEqual([given])
        expect(await dotsOf(second.id)).toEqual([given])
    })

    test('dots for not showing up are refused for one who showed up or is not registered, and none are given', async () => {
        const event = await createTestEvent('Dots refused list event')
        const absent = await createTestUser('dotabsentthree')
        const attended = await createTestUser('dotattended')
        const stranger = await createTestUser('dotstrangertwo')
        await register(event.id, absent.id)
        await register(event.id, attended.id)
        await eventRegistrationOperations.registerAttendance({
            params: { eventId: event.id, userId: attended.id, registeredById: giverId },
            session: giverSession,
        })

        await expect(giveDots(event.id, [absent.id, attended.id])).rejects.toMatchObject({
            errorCode: 'BAD DATA',
            errors: [{ message: 'Noen av brukerne møtte opp, eller hadde ikke plass på arrangementet.' }],
        })
        await expect(giveDots(event.id, [absent.id, stranger.id])).rejects.toMatchObject({
            errorCode: 'DISSALLOWED',
            errors: [{ message: 'Noen av brukerne er ikke påmeldt arrangementet.' }],
        })
        expect(await dotsOf(absent.id)).toEqual([])
    })

    test('more dots each than may be given at once are refused', async () => {
        const { mostAtOnce } = eventDotRules
        const event = await createTestEvent('Dots capped event')
        const absent = await createTestUser('dotabsentfour')
        await register(event.id, absent.id)

        await expect(giveDots(event.id, [absent.id], { value: mostAtOnce + 1 })).rejects.toMatchObject({
            errorCode: 'BAD DATA',
            parseError: { error: { issues: [expect.objectContaining({
                message: `Kan gi høyst ${mostAtOnce} prikker om gangen.`,
            })] } },
        })
        expect(await giveDots(event.id, [absent.id], { value: mostAtOnce })).toEqual({ count: 1 })
    })

    test('dots for not showing up are refused to a plain member and to a visitor', async () => {
        const event = await createTestEvent('Dots refused event')
        const absent = await createTestUser('dotabsentfive')
        await register(event.id, absent.id)

        await expect(giveDots(event.id, [absent.id], { session: memberSession, accuserId: memberId }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED', errors: [{ message: notEventAdmin }] })
        await expect(giveDots(event.id, [absent.id], { session: Session.empty(), accuserId: memberId }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        expect(await dotsOf(absent.id)).toEqual([])
    })
})
