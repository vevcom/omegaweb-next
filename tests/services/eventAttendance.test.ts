import { queriesWaitForALock, whileLocked } from 'tests/eventLock'
import { eventDotRules } from '@/services/events/dotRules'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { dotOperations } from '@/services/dots/operations'
import { userOperations } from '@/services/users/operations'
import { prisma } from '@/prisma-pn-client-instance'
import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { RegistrantDotReason } from '@/services/events/registration/types'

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

/** The start of an event is reached, with those registered who registered before it. */
const haveStarted = (eventId: number) => prisma.event.update({
    where: { id: eventId },
    data: { eventStart: new Date(Date.now() - HOUR) },
})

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

    const giveDot = (
        eventId: number,
        userId: number,
        { session = giverSession, accuserId = giverId, eventReason = 'LATE_ARRIVAL', reason = '' }: {
            session?: typeof giverSession,
            accuserId?: number,
            eventReason?: RegistrantDotReason,
            reason?: string,
        } = {},
    ) => eventRegistrationOperations.createDot({
        params: { eventId, accuserId, userId },
        data: { value: 2, reason, eventReason },
        session,
    })

    const giveDots = (
        eventId: number,
        userIds: number[],
        { value = 1, session = giverSession, accuserId = giverId, reason = 'Møtte ikke opp' } = {},
    ) => eventRegistrationOperations.createDotsForNonattendingUsers({
        params: { eventId, accuserId },
        data: { value, reason, userIds },
        session,
    })

    const dotsOf = (userId: number) => prisma.dot.findMany({
        where: { userId },
        orderBy: { id: 'asc' },
        select: { value: true, reason: true, accuserId: true, eventId: true, eventReason: true },
    })

    const absentees = async (eventId: number) => (await eventRegistrationOperations.readNotAttended({
        params: { eventId },
        session: giverSession,
    })).map(registration => registration.user.id)

    test('a dot is given in the name of the giver, with why and the event named in its reason', async () => {
        const event = await createTestEvent('Dot giving event')
        const user = await createTestUser('dotone')
        await register(event.id, user.id)

        await giveDot(event.id, user.id)
        await giveDot(event.id, user.id, { eventReason: 'BEHAVIOUR', reason: 'Knuste et glass' })

        const given = { value: 2, accuserId: giverId, eventId: event.id }
        expect(await dotsOf(user.id)).toEqual([
            { ...given, reason: 'Kom for sent (Dot giving event)', eventReason: 'LATE_ARRIVAL' },
            { ...given, reason: 'Knuste et glass (Dot giving event)', eventReason: 'BEHAVIOUR' },
        ])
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

        await expect(giveDot(event.id, user.id, { session: memberSession, accuserId: memberId })).rejects.toMatchObject({
            errorCode: 'UNAUTHORIZED',
            errors: [{ message: notEventAdmin }],
        })
        await expect(giveDot(event.id, user.id, { session: Session.empty(), accuserId: memberId }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        expect(await dotsOf(user.id)).toEqual([])
    })

    test('a dot cannot be given in the name of someone other than the one logged in', async () => {
        const event = await createTestEvent('Dot impersonation event')
        const user = await createTestUser('dotthree')
        await register(event.id, user.id)

        await expect(giveDot(event.id, user.id, { accuserId: memberId }))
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
        await haveStarted(event.id)

        expect(await giveDots(event.id, [first.id, second.id], { value: 3 })).toEqual({ count: 2 })

        const given = {
            value: 3,
            reason: 'Møtte ikke opp (Dots absentee event)',
            accuserId: giverId,
            eventId: event.id,
            eventReason: 'NO_SHOW',
        }
        expect(await dotsOf(first.id)).toEqual([given])
        expect(await dotsOf(second.id)).toEqual([given])
    })

    test('those who did not show up are told so when the giver writes nothing', async () => {
        const event = await createTestEvent('Dots wordless event')
        const user = await createTestUser('dotwordless')
        await register(event.id, user.id)
        await haveStarted(event.id)

        await giveDots(event.id, [user.id], { reason: '' })

        expect(await dotsOf(user.id)).toMatchObject([{ reason: 'Møtte ikke opp (Dots wordless event)' }])
    })

    test('dots for not showing up are refused for one who showed up or is not registered, and none are given', async () => {
        const event = await createTestEvent('Dots refused list event')
        const absent = await createTestUser('dotabsentthree')
        const attended = await createTestUser('dotattended')
        const stranger = await createTestUser('dotstrangertwo')
        await register(event.id, absent.id)
        await register(event.id, attended.id)
        await haveStarted(event.id)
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

    test('no dot for not showing up is given before the event starts, and another may be', async () => {
        const event = await createTestEvent('Dots early event')
        const user = await createTestUser('dotearly')
        await register(event.id, user.id)
        const isRefused = async () => {
            const message = 'Arrangementet har ikke startet, så ingen kan få prikker for ikke å ha møtt opp ennå.'
            const refusal = { errorCode: 'BAD DATA', errors: [{ message }] }
            await expect(giveDot(event.id, user.id, { eventReason: 'NO_SHOW' })).rejects.toMatchObject(refusal)
            await expect(giveDots(event.id, [user.id])).rejects.toMatchObject(refusal)
        }

        await isRefused()
        const past = new Date(Date.now() - HOUR)
        // The same start and end is an event whose time is not set.
        await prisma.event.update({ where: { id: event.id }, data: { eventStart: past, eventEnd: past } })
        await isRefused()
        await giveDot(event.id, user.id, { eventReason: 'BEHAVIOUR' })
        expect(await dotsOf(user.id)).toMatchObject([{ eventReason: 'BEHAVIOUR' }])

        await prisma.event.update({ where: { id: event.id }, data: { eventEnd: new Date(Date.now() + HOUR) } })
        expect(await giveDots(event.id, [user.id])).toEqual({ count: 1 })
    })

    test('a page of the release before, which sends no reason, gives a dot with the event and its own words', async () => {
        const event = await createTestEvent('Dots old page event')
        const user = await createTestUser('dotoldpage')
        await register(event.id, user.id)

        for (const reason of ['Ropte', '']) {
            await eventRegistrationOperations.createDot({
                params: { eventId: event.id, accuserId: giverId, userId: user.id },
                data: { value: 1, reason },
                session: giverSession,
            })
        }

        expect(await dotsOf(user.id)).toMatchObject([
            { reason: 'Ropte (Dots old page event)', eventId: event.id, eventReason: null },
            { reason: 'Dots old page event', eventId: event.id, eventReason: null },
        ])
    })

    test('a dot is changed whatever the length of the reason it was given', async () => {
        const event = await createTestEvent('Dots long event '.padEnd(70, 'x'))
        const users = [await createTestUser('dotlongone'), await createTestUser('dotlongtwo')]
        for (const user of users) await register(event.id, user.id)
        await haveStarted(event.id)
        const words = 'a'.repeat(200)
        await giveDot(event.id, users[0].id, { reason: words })
        await giveDots(event.id, [users[1].id], { reason: words })

        const given = await prisma.dot.findMany({ where: { eventId: event.id } })
        expect(given).toHaveLength(2)
        for (const { id, reason } of given) {
            expect(reason).toBe(`${words} (${event.name})`)
            const change = (data: { value?: number, reason?: string }) => (
                dotOperations.update.internalCall({ params: { id }, data })
            )
            expect(await change({ value: 7, reason })).toMatchObject({ value: 7, reason })

            const longest = 'b'.repeat(reason.length)
            expect(await change({ reason: longest })).toMatchObject({ value: 7, reason: longest })
            await expect(change({ reason: `${longest}b` })).rejects.toMatchObject({
                errorCode: 'BAD DATA',
                parseError: { error: { issues: [{ path: ['reason'], message: 'Begrunnelse kan ha maks 273 tegn' }] } },
            })
        }
    })

    test('a dot for a deregistration is not given by hand', async () => {
        const event = await createTestEvent('Dots by hand event')
        const user = await createTestUser('dotbyhand')
        await register(event.id, user.id)
        const sent: object = { value: 1, reason: '', eventReason: 'LATE_DEREGISTRATION' }

        const pressed: unknown = Reflect.apply(eventRegistrationOperations.createDot, undefined, [{
            params: { eventId: event.id, accuserId: giverId, userId: user.id },
            data: sent,
            session: giverSession,
        }])
        await expect(pressed).rejects.toMatchObject({
            errorCode: 'BAD DATA',
            parseError: { error: { issues: [expect.objectContaining({ path: ['eventReason'] })] } },
        })
        expect(await dotsOf(user.id)).toEqual([])
    })

    test('one given a dot for not showing up leaves the list of those to be given one, until it is taken back', async () => {
        const [event, other] = [await createTestEvent('Dots list event'), await createTestEvent('Dots other event')]
        const [first, second] = [await createTestUser('dotlistone'), await createTestUser('dotlisttwo')]
        for (const { id } of [event, other]) {
            await register(id, first.id)
            await register(id, second.id)
            await haveStarted(id)
        }

        await giveDot(event.id, first.id, { eventReason: 'BEHAVIOUR' })
        expect(await absentees(event.id)).toEqual([first.id, second.id])
        await giveDots(event.id, [first.id])
        expect(await absentees(event.id)).toEqual([second.id])
        await giveDot(event.id, second.id, { eventReason: 'NO_SHOW' })
        expect(await absentees(event.id)).toEqual([])
        expect(await absentees(other.id)).toEqual([first.id, second.id])

        const dot = await prisma.dot.findFirstOrThrow({ where: { userId: first.id, eventReason: 'NO_SHOW' } })
        await dotOperations.destroy.internalCall({ params: { id: dot.id } })
        expect(await absentees(event.id)).toEqual([first.id])
    })

    test('a second dot for not showing up is refused, also with others in the list, who are then given none', async () => {
        const event = await createTestEvent('Dots again event')
        const [first, second] = [await createTestUser('dotagainone'), await createTestUser('dotagaintwo')]
        await register(event.id, first.id)
        await register(event.id, second.id)
        await haveStarted(event.id)
        await giveDots(event.id, [first.id])

        await expect(giveDots(event.id, [first.id, second.id])).rejects.toMatchObject({
            errorCode: 'DUPLICATE',
            errors: [{ message: 'Noen av brukerne har allerede fått prikker for ikke å ha møtt opp. Last siden på nytt.' }],
        })
        await expect(giveDot(event.id, first.id, { eventReason: 'NO_SHOW' })).rejects.toMatchObject({
            errorCode: 'DUPLICATE',
            errors: [{ message: 'Denne brukeren har allerede fått prikker for ikke å ha møtt opp.' }],
        })
        expect(await dotsOf(first.id)).toHaveLength(1)
        expect(await dotsOf(second.id)).toEqual([])
    })

    test('of two who give dots for not showing up at once, one does', async () => {
        const event = await createTestEvent('Dots at once event')
        const user = await createTestUser('dotatonce')
        await register(event.id, user.id)
        await haveStarted(event.id)

        const { pressing } = await whileLocked(event.id, async () => {
            const presses = Promise.allSettled([
                giveDots(event.id, [user.id]),
                giveDots(event.id, [user.id]),
                giveDot(event.id, user.id, { eventReason: 'NO_SHOW' }),
            ])
            await queriesWaitForALock(3)
            return { pressing: presses }
        })

        expect((await pressing).filter(press => press.status === 'fulfilled')).toHaveLength(1)
        expect(await dotsOf(user.id)).toHaveLength(1)
    })

    test('dots wait their turn behind the sign-ups for more than five seconds', async () => {
        const event = await createTestEvent('Dots queued event')
        const [late, absent] = [await createTestUser('dotqueuedlate'), await createTestUser('dotqueuedabsent')]
        await register(event.id, late.id)
        await register(event.id, absent.id)
        await haveStarted(event.id)

        const { pressing } = await whileLocked(event.id, async () => {
            const presses = Promise.allSettled([giveDot(event.id, late.id), giveDots(event.id, [absent.id])])
            await queriesWaitForALock(2)
            // Longer than a transaction may take by default.
            await new Promise(resolve => setTimeout(resolve, 5500))
            return { pressing: presses }
        })

        expect((await pressing).map(press => press.status)).toEqual(['fulfilled', 'fulfilled'])
    }, 30_000)

    test('one who showed up or only waited is given no dot for not showing up, but may be given another', async () => {
        const event = await createTestEvent('Dots came event', 1)
        const [came, waiting] = [await createTestUser('dotcame'), await createTestUser('dotwaiting')]
        await register(event.id, came.id)
        await register(event.id, waiting.id)
        await haveStarted(event.id)
        await eventRegistrationOperations.registerAttendance({
            params: { eventId: event.id, userId: came.id, registeredById: giverId },
            session: giverSession,
        })

        for (const { id } of [came, waiting]) {
            await expect(giveDot(event.id, id, { eventReason: 'NO_SHOW' })).rejects.toMatchObject({
                errorCode: 'BAD DATA',
                errors: [{ message: 'Denne brukeren møtte opp, eller hadde ikke plass på arrangementet.' }],
            })
            await giveDot(event.id, id)
            expect(await dotsOf(id)).toMatchObject([{ eventReason: 'LATE_ARRIVAL' }])
        }
    })

    test('a dot stays, with why it was given, once its event is deleted', async () => {
        const event = await createTestEvent('Dots deleted event')
        const user = await createTestUser('dotdeletedevent')
        await register(event.id, user.id)
        await haveStarted(event.id)
        await giveDots(event.id, [user.id])

        await eventOperations.destroy.internalCall({ params: { id: event.id } })

        expect(await dotsOf(user.id)).toMatchObject([
            { reason: 'Møtte ikke opp (Dots deleted event)', eventId: null, eventReason: 'NO_SHOW' },
        ])
    })

    test('more dots each than may be given at once are refused', async () => {
        const { mostAtOnce } = eventDotRules
        const event = await createTestEvent('Dots capped event')
        const absent = await createTestUser('dotabsentfour')
        await register(event.id, absent.id)
        await haveStarted(event.id)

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
