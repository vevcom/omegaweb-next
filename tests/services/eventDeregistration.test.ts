import { checksOf } from 'tests/migrations/checks'
import { queriesWaitForALock, settled } from 'tests/eventLock'
import { recordSentMail, refusedWith, testSession } from 'tests/utils'
import { createAdministrators } from 'tests/eventSetup'
import { prisma } from '@/prisma-pn-client-instance'
import { displayDots } from '@/services/dots/display'
import { eventDotRules } from '@/services/events/dotRules'
import { answerMailOf } from '@/services/events/deregistration/answerMail'
import { eventDeregistrationOperations } from '@/services/events/deregistration/operations'
import { deregistrationAnswerMail } from '@/services/events/deregistration/deregistrationAnswerMail'
import { eventNotificationOperations } from '@/services/events/notifications/operations'
import { eventOperations } from '@/services/events/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { lockEvent } from '@/services/events/registration/queue'
import { slotPlacingSetupOf, slotsToPlaceIn, variantSetupsOf, withPlacesOfSlots } from '@/services/events/setupDraft'
import { eventSlotOperations } from '@/services/events/slots/operations'
import { slotScheduleSetupOf } from '@/services/events/slots/schedule'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerMovementOperations } from '@/services/ledger/movements/operations'
import { userOperations } from '@/services/users/operations'
import { afterAll, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { readFileSync } from 'node:fs'
import type { DeregistrationAnswer } from '@/services/events/deregistration/answerMail'
import type { AnswerMessage } from '@/services/events/deregistration/types'
import type { AnySession } from '@/auth/session/Session'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'
import type { VisibilityRequirement } from '@/services/visibility/types'

const migration = readFileSync(
    'src/prisma/migrations/20261227201000_event_deregistration_requests/migration.sql',
    'utf8',
)

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const eventStart = new Date(Math.floor(Date.now() / HOUR) * HOUR + 48 * HOUR)
const PRICE_KRONER = 50
const PRICE = PRICE_KRONER * 100
const STARTING_BALANCE = 100_00
const lateDots = eventDotRules.suggested.ORDINARY.LATE_DEREGISTRATION

const answered = refusedWith('Ønsket er allerede behandlet.')
const attended = refusedWith('Påmeldingen er markert som møtt, så den kan ikke meldes av.')

const notifySpy = jest.spyOn(eventNotificationOperations.internal.createInfoNotification, 'internalCall')
let sentMail: ReturnType<typeof recordSentMail>
let administrators: VisibilityRequirement[]
let administrator: UserFiltered
let asAdministrator: AnySession
let accountId: number
let usersMade = 0

beforeAll(async () => {
    for (const check of checksOf(migration)) await prisma.$executeRawUnsafe(check)
    administrators = await createAdministrators('deregistration-admins')
    administrator = await createUser()
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    asAdministrator = testSession({
        user: administrator,
        memberships: [{ groupId: administrators[0].conditions[0].groupId, order, active: true, admin: false }],
    })
    const group = await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order,
            manualGroup: { create: { name: 'deregistration-account', shortName: 'deregistration-account' } },
        },
    })
    accountId = (await ledgerAccountOperations.create.internalCall({
        data: { name: 'deregistration-account', groupIds: [group.id] },
    })).id
})

beforeEach(() => {
    notifySpy.mockReset()
    notifySpy.mockResolvedValue({ notification: null })
    sentMail = recordSentMail()
})

afterAll(() => notifySpy.mockRestore())

describe('asking to be deregistered', () => {
    test('leaves the registration as it is, with the request open and the reason in it', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const registration = await register(eventId, user)
        const before = await prisma.eventRegistration.findUniqueOrThrow({ where: { id: registration.id } })

        await ask(user, registration.id, ' Syk ')

        expect(await prisma.eventRegistration.findUniqueOrThrow({ where: { id: registration.id } })).toEqual(before)
        expect(await requestOf(registration.id)).toMatchObject({
            state: 'OPEN', reason: 'Syk', eventId, userId: user.id, decidedAt: null,
        })
        const own = await eventRegistrationOperations.readOfUser({
            params: { eventId, userId: user.id },
            session: testSession({ user }),
        })
        expect(own?.deregistrationRequest?.state).toBe('OPEN')
        expect(sentMail).not.toHaveBeenCalled()
        expect(notifySpy).not.toHaveBeenCalled()
    })

    test('needs no reason, and is refused while one is open', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)

        await ask(user, id)
        expect((await requestOf(id)).reason).toBeNull()
        await expect(ask(user, id, 'En gang til')).rejects.toMatchObject(
            refusedWith('Du har allerede bedt om å bli meldt av.')
        )
        expect((await requestOf(id)).reason).toBeNull()
    })

    test('is refused where the user can leave by themselves, and once the event has started', async () => {
        const { eventId } = await createEvent()
        const [seated, waiting] = [await createUser(), await createUser()]
        const { id } = await register(eventId, seated)
        const { id: waitingId } = await register(eventId, waiting)

        await expect(ask(waiting, waitingId)).rejects.toMatchObject(
            refusedWith('Du har ingen plass å bli meldt av fra.')
        )
        await prisma.event.update({ where: { id: eventId }, data: { bindingRegistration: false } })
        await expect(ask(seated, id)).rejects.toMatchObject(
            refusedWith('Du kan bare be om å bli meldt av når påmeldingen er bindende.')
        )
        await prisma.event.update({
            where: { id: eventId },
            data: { bindingRegistration: true, eventStart: new Date(Date.now() - HOUR) },
        })
        await expect(ask(seated, id)).rejects.toMatchObject(
            refusedWith('Arrangementet har startet. Ta kontakt med arrangørene.')
        )
        expect(await prisma.eventDeregistrationRequest.count({ where: { eventId } })).toBe(0)
    })

    test('is refused one marked as attended, also before the start', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await takeAttendance(id)

        await expect(ask(user, id)).rejects.toMatchObject(attended)
        expect(await prisma.eventDeregistrationRequest.count({ where: { eventId } })).toBe(0)
    })

    test('is for the user of the registration alone, and not for a guest', async () => {
        const { eventId } = await createEvent({ places: 2 })
        const { id } = await register(eventId, await createUser())
        const guest = await eventRegistrationOperations.createGuest.internalCall({
            params: { eventId },
            data: { name: 'Gjest', note: '' },
        })

        await expect(ask(await createUser(), id)).rejects.toThrow()
        await expect(eventDeregistrationOperations.request({
            params: { registrationId: guest.id, toldDots: 0 },
            data: { reason: '' },
            session: asAdministrator,
        })).rejects.toMatchObject(refusedWith('Bare arrangørene kan melde av en gjest.'))
        expect(await prisma.eventDeregistrationRequest.count({ where: { eventId } })).toBe(0)
    })
})

describe('approving', () => {
    test('gives the place and the slot to the first who waits, and mails the one who asked', async () => {
        const { eventId, slotIds } = await createEvent({ slotted: true })
        const [user, first, second] = [await createUser(), await createUser(), await createUser()]
        const { id } = await register(eventId, user, slotIds[0])
        const { id: firstId } = await register(eventId, first)
        const { id: secondId } = await register(eventId, second)
        await ask(user, id, 'Syk')
        const request = await requestOf(id)

        await approve(request.id)

        expect(await prisma.eventRegistration.findUnique({ where: { id } })).toBeNull()
        expect(await prisma.eventRegistration.findUnique({ where: { id: firstId } }))
            .toMatchObject({ state: 'IN_QUOTA', slotId: slotIds[0] })
        expect(await prisma.eventRegistration.findUnique({ where: { id: secondId } }))
            .toMatchObject({ state: 'WAITING_LIST' })
        expect(notifySpy.mock.calls.flatMap(([call]) => call.data.audience?.userIds ?? [])).toEqual([first.id])
        expect(await prisma.eventDeregistrationRequest.findUniqueOrThrow({ where: { id: request.id } })).toMatchObject({
            state: 'APPROVED',
            reason: 'Syk',
            registrationId: null,
            decidedById: administrator.id,
            decidedAt: expect.any(Date),
        })
        expect(mails()).toEqual([{
            to: user.email,
            subject: 'Du er meldt av arrangementet',
            html: 'Arrangørene har godtatt at du meldes av Fest &amp; moro. Du får ingen prikker for avmeldingen.',
        }])

        // Not final: they queue again as anyone does.
        expect(await register(eventId, user)).toMatchObject({ state: 'WAITING_LIST' })
    })

    test('gives back what was paid on the site, and says so', async () => {
        const { eventId } = await createEvent({ paid: true })
        const user = await createUser({ funded: true })
        const { id } = await register(eventId, user)
        await pay(eventId, user)
        await ask(user, id)
        expect(await balanceOf(user)).toBe(STARTING_BALANCE - PRICE)

        await approve((await requestOf(id)).id)

        expect(await balanceOf(user)).toBe(STARTING_BALANCE)
        expect(mails()[0].html).toBe(
            'Arrangørene har godtatt at du meldes av Fest &amp; moro. Du får ingen prikker for avmeldingen. '
            + 'Det du betalte, er tilbake på kontoen din på nettsiden.'
        )
    })

    test('names the variant where there are several, and says who gives back what was paid by hand', async () => {
        const { eventId, variantIds } = await createEvent({ paid: true, variants: 2 })
        const user = await createUser()
        const { id } = await register(eventId, user, undefined, variantIds[1])
        await eventRegistrationOperations.setManuallyPaid.internalCall({
            params: { registrationId: id },
            data: { manuallyPaid: true },
        })
        await ask(user, id)

        await approve((await requestOf(id)).id)

        expect(mails()[0].html).toBe(
            'Arrangørene har godtatt at du meldes av Fest &amp; moro, Variant 1. Du får ingen prikker for avmeldingen. '
            + 'Det du har betalt utenom nettsiden, må arrangørene betale tilbake selv.'
        )
    })

    test('is refused for one marked as attended, and while the registration waits', async () => {
        const { eventId, variantIds } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        const request = await requestOf(id)

        await takeAttendance(id)
        await expect(approve(request.id)).rejects.toMatchObject(attended)

        await prisma.eventRegistration.update({
            where: { id },
            data: { attendedAt: null, state: 'WAITING_LIST', quotaId: null, waitingListVariantId: variantIds[0] },
        })
        await expect(approve(request.id)).rejects.toMatchObject(
            refusedWith('Påmeldingen står på ventelisten nå, så brukeren kan melde seg av selv.')
        )
        expect(await requestOf(id)).toMatchObject({ id: request.id, state: 'OPEN' })
        expect(sentMail).not.toHaveBeenCalled()
    })

    test('waits for an attendance being taken, and does not remove one marked as attended by it', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        const request = await requestOf(id)

        const { approving } = await prisma.$transaction(async tx => {
            await takeAttendance(id, tx)
            const started = settled(approve(request.id))
            await queriesWaitForALock(1)
            return { approving: started }
        }, { timeout: 20_000 })

        expect(await approving).toMatchObject({ ok: false, error: attended })
        expect(await requestOf(id)).toMatchObject({ id: request.id, state: 'OPEN' })
        expect(sentMail).not.toHaveBeenCalled()
    })

    test('stands when the mail fails', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        sentMail.mockRejectedValue(new Error('No mail server'))

        await approve((await requestOf(id)).id)

        expect(await prisma.eventRegistration.findUnique({ where: { id } })).toBeNull()
    })
})

describe('denying', () => {
    test('is taken without a message, as from a page of the release before, and mails the standard text', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        const denying = eventDeregistrationOperations.deny({
            params: { requestId: (await requestOf(id)).id, decidedById: administrator.id },
            session: asAdministrator,
        })

        await denying

        expect(mails().map(mail => mail.html)).toEqual([
            'Arrangørene har avslått at du meldes av Fest &amp; moro. Du har fortsatt plassen din.',
        ])
    })

    test('leaves the registration and mails the one who asked, who may ask again', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id, 'Vil ikke')
        const request = await requestOf(id)

        await deny(request.id)

        expect(await prisma.eventRegistration.findUnique({ where: { id } })).toMatchObject({ state: 'IN_QUOTA' })
        expect(await requestOf(id)).toMatchObject({ state: 'DENIED', decidedById: administrator.id })
        expect(mails()).toEqual([{
            to: user.email,
            subject: 'Du er fortsatt påmeldt arrangementet',
            html: 'Arrangørene har avslått at du meldes av Fest &amp; moro. Du har fortsatt plassen din.',
        }])
        await expect(approve(request.id)).rejects.toMatchObject(answered)

        await ask(user, id, 'Syk')
        expect(await requestOf(id)).toMatchObject({
            id: request.id, state: 'OPEN', reason: 'Syk', decidedById: null, decidedAt: null,
        })
        await approve(request.id)
        expect(await prisma.eventRegistration.findUnique({ where: { id } })).toBeNull()
    })
})

describe('the mail of an answer', () => {
    const gone = 'Arrangørene har godtatt at du meldes av'
    const onSite = 'Det du betalte, er tilbake på kontoen din på nettsiden.'
    const byHand = 'Det du har betalt utenom nettsiden, må arrangørene betale tilbake selv.'
    test.each([
        ['Fest & <moro>', null, 'Fest &amp; &lt;moro&gt;'],
        ['Fest\n"nå"', 'Med\r\nmat & \'vin\'', 'Fest\n&quot;nå&quot;, Med\r\nmat &amp; &#39;vin&#39;'],
    ])('is as the release before sent it while its text is unchanged, for %j, %j', async (eventName, variantName, place) => {
        const told = async (answer: DeregistrationAnswer, paid = false, manuallyPaid = false) => {
            sentMail.mockClear()
            const request = { id: 1, email: 'test@omega.ntnu.no', eventName, variantName, paid, manuallyPaid }
            await deregistrationAnswerMail.sendOrLog.internalCall({ data: { request, answer, message: undefined } })
            return mails().map(mail => mail.html)
        }

        for (const [dots, given] of [[0, 'ingen prikker'], [1, '1 prikk'], [3, '3 prikker']] as const) {
            const text = `${gone} ${place}. Du får ${given} for avmeldingen.`
            const answer = { state: 'APPROVED', dots } as const
            expect(await told(answer)).toEqual([text])
            expect(await told(answer, true)).toEqual([`${text} ${onSite}`])
            expect(await told(answer, false, true)).toEqual([`${text} ${byHand}`])
            expect(await told(answer, true, true)).toEqual([`${text} ${onSite} ${byHand}`])
        }
        for (const [paid, manuallyPaid] of [[false, false], [true, false], [false, true], [true, true]]) {
            expect(await told({ state: 'DENIED' }, paid, manuallyPaid)).toEqual([
                `Arrangørene har avslått at du meldes av ${place}. Du har fortsatt plassen din.`,
            ])
        }
    })

    test.each([1, 2])('is the one its administrators are shown, on an event with %i variants', async variants => {
        const { eventId, variantIds } = await createEvent({ variants })
        const user = await createUser()
        const { id } = await register(eventId, user, undefined, variantIds[0])
        await ask(user, id)
        const [open] = await eventDeregistrationOperations.readOpenOfEvent({ params: { eventId }, session: asAdministrator })

        await deny(open.id)

        const { subject, text } = answerMailOf(open, { state: 'DENIED' })
        expect(text).toContain(variants > 1 ? 'Fest & moro, Variant 0.' : 'Fest & moro.')
        expect(mails()).toEqual([{ to: user.email, subject, html: text.replace('&', '&amp;') }])
    })

    test('is what the administrator wrote, as text, with what was decided below it', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        const request = await requestOf(id)

        await deny(request.id, { text: '  Hei!\nVi trenger <b>deg</b> & "lua".\r\n<script>alert(1)</script>  ' })
        await ask(user, id)
        await approve(request.id, 2, { text: 'God bedring, ingen prikker.' })

        expect(mails()).toEqual([{
            to: user.email,
            subject: 'Du er fortsatt påmeldt arrangementet',
            html: 'Hei!<br>Vi trenger &lt;b&gt;deg&lt;/b&gt; &amp; &quot;lua&quot;.<br>'
                + '&lt;script&gt;alert(1)&lt;/script&gt;<br><br>'
                + 'Registrert på nettsiden: Du er fortsatt påmeldt Fest &amp; moro.',
        }, {
            to: user.email,
            subject: 'Du er meldt av arrangementet',
            html: 'God bedring, ingen prikker.<br><br>'
                + 'Registrert på nettsiden: Du er meldt av Fest &amp; moro, og får 2 prikker.',
        }])
    })

    test('is not sent where the administrator chose none, and the answer stands', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        const request = await requestOf(id)

        await deny(request.id, null)
        expect(await requestOf(id)).toMatchObject({ state: 'DENIED' })
        await ask(user, id)
        await approve(request.id, 2, null)

        expect(await prisma.eventRegistration.findUnique({ where: { id } })).toBeNull()
        expect(await dotsOf(user)).toHaveLength(1)
        expect(sentMail).not.toHaveBeenCalled()
    })

    test('is refused with the answer when it says nothing or is too long', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        const request = await requestOf(id)

        for (const text of ['', ' \n ', '\u200B\u2060', '\u3164\uFE0F', '\u2800\u0000', 'a'.repeat(2001)]) {
            await expect(approve(request.id, 0, { text })).rejects.toThrow()
            await expect(deny(request.id, { text })).rejects.toThrow()
        }
        expect(await requestOf(id)).toMatchObject({ state: 'OPEN' })
        expect(sentMail).not.toHaveBeenCalled()

        await deny(request.id, { text: 'a'.repeat(2000) })
        expect(sentMail).toHaveBeenCalledTimes(1)
    })
})

test('a request two administrators answer at once is answered once, with one refund, one dot and one mail', async () => {
    const { eventId } = await createEvent({ paid: true })
    const user = await createUser({ funded: true })
    const { id } = await register(eventId, user)
    await pay(eventId, user)
    await ask(user, id)
    const request = await requestOf(id)

    const answers = await atOnce(eventId, [
        () => approve(request.id, 2, { text: 'Fra den ene' }),
        () => approve(request.id, 2),
        () => deny(request.id, { text: 'Fra den andre' }),
    ])

    const refused = answers.filter(answer => answer.status === 'rejected').map((answer): unknown => answer.reason)
    expect(refused).toEqual([expect.objectContaining(answered), expect.objectContaining(answered)])
    expect(sentMail).toHaveBeenCalledTimes(1)
    const { state } = await prisma.eventDeregistrationRequest.findUniqueOrThrow({ where: { id: request.id } })
    expect(await balanceOf(user)).toBe(state === 'APPROVED' ? STARTING_BALANCE : STARTING_BALANCE - PRICE)
    expect(await dotsOf(user)).toHaveLength(state === 'APPROVED' ? 1 : 0)
})

describe('the dots of a deregistration', () => {
    test('are suggested as the user was told when they asked, also once the event is moved', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        expect(await dotsToldOf(eventId, user)).toBe(0)
        await makeLate(eventId)
        expect(await dotsToldOf(eventId, user)).toBe(lateDots)

        await ask(user, id, '', lateDots)
        await prisma.event.update({ where: { id: eventId }, data: { eventStart } })

        expect(await dotsToldOf(eventId, user)).toBe(0)
        expect(await dotsSuggestedAt(eventId)).toEqual([lateDots])
    })

    test('are told anew to one who was told another number, before their request is taken', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await makeLate(eventId)

        await expect(ask(user, id)).rejects.toMatchObject(
            refusedWith(`Avmeldingen gir nå trolig ${displayDots(lateDots)}. Last siden på nytt før du ber om den.`)
        )
        expect(await prisma.eventDeregistrationRequest.count({ where: { eventId } })).toBe(0)
    })

    test('are suggested anew to one who asks again after a denial', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        expect(await dotsSuggestedAt(eventId)).toEqual([0])
        await deny((await requestOf(id)).id)
        await makeLate(eventId)

        await ask(user, id, '', lateDots)

        expect(await dotsSuggestedAt(eventId)).toEqual([lateDots])
    })

    test('are none to one who just got the place from the waiting list', async () => {
        const { eventId } = await createEvent()
        const [first, user] = [await createUser(), await createUser()]
        const { id: firstId } = await register(eventId, first)
        const { id } = await register(eventId, user)
        await makeLate(eventId)
        await eventRegistrationOperations.destroyAsAdmin.internalCall({ params: { registrationId: firstId } })

        expect(await dotsToldOf(eventId, user)).toBe(0)
        await ask(user, id)
        expect(await dotsSuggestedAt(eventId)).toEqual([0])
    })

    test('are as many as the administrator chooses, in their name, and in the mail', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await makeLate(eventId)
        await ask(user, id, '', lateDots)

        await approve((await requestOf(id)).id, 2)

        expect(await dotsOf(user)).toEqual([
            {
                value: 2,
                reason: 'Avmelding (Fest & moro)',
                accuserId: administrator.id,
                eventId,
                eventReason: 'LATE_DEREGISTRATION',
            },
        ])
        expect(mails()[0].html).toBe(
            'Arrangørene har godtatt at du meldes av Fest &amp; moro. Du får 2 prikker for avmeldingen.'
        )
    })

    test('are not given where the approval is refused or none are chosen', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        const request = await requestOf(id)

        await expect(approve(request.id, eventDotRules.mostAtOnce + 1)).rejects.toThrow()
        await takeAttendance(id)
        await expect(approve(request.id, 2)).rejects.toMatchObject(attended)
        await prisma.eventRegistration.update({ where: { id }, data: { attendedAt: null } })
        await approve(request.id, 0)

        expect(await dotsOf(user)).toEqual([])
    })

    test('may be given where what the user was told is not stored, as by the release before', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await prisma.eventDeregistrationRequest.create({ data: { eventId, userId: user.id, registrationId: id } })
        expect(await dotsSuggestedAt(eventId)).toEqual([null])

        await approve((await requestOf(id)).id, 1)

        expect(await dotsOf(user)).toHaveLength(1)
    })

    test('are given while the user is being deleted, who is then not', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        const request = await requestOf(id)

        const { approving, deleting } = await prisma.$transaction(async tx => {
            await tx.$queryRaw`SELECT "id" FROM "EventRegistration" WHERE "id" = ${id} FOR UPDATE`
            const approval = settled(approve(request.id, 2))
            await queriesWaitForALock(1)
            const deletion = settled(userOperations.destroy.internalCall({ params: { id: user.id } }))
            await queriesWaitForALock(2)
            return { approving: approval, deleting: deletion }
        }, { timeout: 20_000 })

        expect(await approving).toMatchObject({ ok: true })
        // By the dot, and not by a deadlock.
        expect(await deleting).toMatchObject({
            ok: false,
            error: refusedWith('Det du viser til finnes ikke, eller noe annet avhenger av det.'),
        })
        expect(await dotsOf(user)).toHaveLength(1)
    })
})

describe('the requests of an event', () => {
    test('are read as they were asked, of those with a place, with what they paid', async () => {
        const { eventId, variantIds } = await createEvent({ places: 4, paid: true })
        const users = [await createUser({ funded: true }), await createUser(), await createUser(), await createUser()]
        const ids: number[] = []
        for (const user of users) ids.push((await register(eventId, user)).id)
        await pay(eventId, users[0])
        await prisma.eventRegistration.update({ where: { id: ids[1] }, data: { manuallyPaid: true } })
        for (const index of [1, 0, 2, 3]) await ask(users[index], ids[index], `Grunn ${index}`)
        await deny((await requestOf(ids[2])).id)
        await prisma.eventRegistration.update({
            where: { id: ids[3] },
            data: { state: 'WAITING_LIST', quotaId: null, waitingListVariantId: variantIds[0] },
        })

        const open = await eventDeregistrationOperations.readOpenOfEvent({ params: { eventId }, session: asAdministrator })

        expect(open).toMatchObject([
            { name: `Test ${users[1].lastname}`, reason: 'Grunn 1', takesPayment: true, paid: false, manuallyPaid: true },
            { name: `Test ${users[0].lastname}`, reason: 'Grunn 0', takesPayment: true, paid: true, manuallyPaid: false },
        ])
    })

    test('are read and answered by those who administrate it, in their own name', async () => {
        const { eventId } = await createEvent()
        const user = await createUser()
        const { id } = await register(eventId, user)
        await ask(user, id)
        const requestId = (await requestOf(id)).id
        const session = testSession({ user })

        await expect(eventDeregistrationOperations.readOpenOfEvent({ params: { eventId }, session })).rejects.toThrow()
        const params = { requestId, decidedById: user.id }
        for (const asker of [session, asAdministrator]) {
            const approving = eventDeregistrationOperations.approve({ params, data: { dots: 1 }, session: asker })
            await expect(approving).rejects.toThrow()
            await expect(eventDeregistrationOperations.deny({ params, session: asker })).rejects.toThrow()
            const denying = eventDeregistrationOperations.denyWithMessage({ params, data: {}, session: asker })
            await expect(denying).rejects.toThrow()
        }
        expect(await dotsOf(user)).toEqual([])
        expect(await requestOf(id)).toMatchObject({ state: 'OPEN' })
    })
})

type Registered = { eventId: number, variantIds: number[], user: UserFiltered, id: number }

describe('a request goes with its registration', () => {
    test.each<[string, (made: Registered) => Promise<unknown>]>([
        ['removed by an administrator', ({ id }) => (
            eventRegistrationOperations.destroyAsAdmin.internalCall({ params: { registrationId: id } })
        )],
        ['given up by its user once it is no longer binding', async ({ eventId, user, id }) => {
            await prisma.event.update({ where: { id: eventId }, data: { bindingRegistration: false } })
            await eventRegistrationOperations.destroy({
                params: { registrationId: id },
                session: testSession({ user }),
            })
        }],
        ['removed as the schedule is replaced', ({ eventId }) => replaceSchedule(eventId)],
        ['removed as its user, back on the waiting list, gets a place in another variant', async ({
            eventId, variantIds, user, id,
        }) => {
            await prisma.eventRegistration.update({
                where: { id },
                data: { state: 'WAITING_LIST', quotaId: null, slotId: null, waitingListVariantId: variantIds[0] },
            })
            const slot = await prisma.eventSlot.findFirstOrThrow({ where: { variantId: variantIds[1] } })
            await register(eventId, user, slot.id, variantIds[1])
        }],
        ['deleted with the event', ({ eventId }) => eventOperations.destroy.internalCall({ params: { id: eventId } })],
        ['left without a user as they are deleted', ({ user }) => (
            userOperations.destroy.internalCall({ params: { id: user.id } })
        )],
        ['deleted by a server that knows of no requests', ({ id }) => (
            prisma.$executeRaw`DELETE FROM "EventRegistration" WHERE "id" = ${id}`
        )],
    ])('%s', async (_, remove) => {
        const { eventId, variantIds, slotIds } = await createEvent({ slotted: true, variants: 2 })
        const user = await createUser()
        const { id } = await register(eventId, user, slotIds[0], variantIds[0])
        await ask(user, id)
        const request = await requestOf(id)

        await remove({ eventId, variantIds, user, id })

        expect(await prisma.eventDeregistrationRequest.findUnique({ where: { id: request.id } })).toBeNull()
        expect(sentMail).not.toHaveBeenCalled()
    })
})

test('the database keeps a registration for each request but an approved one', async () => {
    const { eventId } = await createEvent()
    const user = await createUser()
    const { id } = await register(eventId, user)
    await ask(user, id)

    for (const data of [{ registrationId: null }, { state: 'APPROVED' as const }]) {
        await expect(prisma.eventDeregistrationRequest.update({ where: { registrationId: id }, data })).rejects.toThrow()
    }
})

async function createUser({ funded = false } = {}) {
    usersMade += 1
    const user = await userOperations.create.internalCall({
        data: {
            email: `deregistration-${usersMade}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: `Testesen ${usersMade}`,
            username: `deregistration-${usersMade}`,
            emailVerified: new Date().toISOString(),
        },
    })
    if (funded) {
        const account = await ledgerAccountOperations.read.internalCall({ params: { userId: user.id } })
        await ledgerMovementOperations.createDeposit.internalCall({
            params: { ledgerAccountId: account.id },
            data: { provider: 'MANUAL', funds: STARTING_BALANCE, manualFees: 0 },
        })
    }
    return user
}

function scheduleOf(slotCount: number) {
    return slotScheduleSetupOf({
        start: eventStart,
        slotMinutes: 10,
        breakMinutes: 5,
        totalMinutes: 15 * slotCount - 5,
        longBreakEveryMinutes: null,
        longBreakMinutes: null,
    })
}

/** A published event with binding registration, a waiting list and as many places in each variant, one unless told. */
async function createEvent({ places = 1, variants = 1, slotted = false, paid = false } = {}) {
    const { id: eventId } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Fest & moro',
            location: 'Lophtet',
            eventStart,
            eventEnd: new Date(eventStart.getTime() + 3 * HOUR),
            visibilityAdminRequirements: administrators,
        },
    })
    await eventOperations.saveSetup.internalCall({
        params: { id: eventId },
        data: {
            waitingList: true,
            bindingRegistration: true,
            variants: Array.from({ length: variants }, (_, index) => ({
                name: `Variant ${index}`,
                registrationStart: new Date(Date.now() - HOUR),
                registrationEnd: new Date(Date.now() + 24 * HOUR),
                ...(paid ? {
                    takesPayment: true,
                    price: PRICE_KRONER,
                    paymentStart: new Date(Date.now() - HOUR),
                    paymentEnd: new Date(Date.now() + 24 * HOUR),
                } : { takesPayment: false }),
                ...(slotted ? { registrationType: 'SLOTTED' as const, ...scheduleOf(places) } : {}),
                quotas: [{ name: 'Alle', places, visibilityRequirements: [] }],
            })),
        },
    })
    if (paid) {
        await eventOperations.connectToLedgerAccount.internalCall({
            params: { id: eventId },
            data: { ledgerAccountId: accountId },
        })
    }
    await prisma.event.update({ where: { id: eventId }, data: { published: true, canBeViewedBy: 'ALL' } })
    const saved = await prisma.eventVariant.findMany({
        where: { eventId },
        orderBy: { id: 'asc' },
        include: { slots: { orderBy: { start: 'asc' } } },
    })
    return {
        eventId,
        variantIds: saved.map(variant => variant.id),
        slotIds: saved[0].slots.map(slot => slot.id),
    }
}

/** Gives the first variant slots at new times, with everyone in it removed. */
async function replaceSchedule(eventId: number) {
    const { variants } = await eventOperations.read.internalCall({ params: { id: eventId } })
    const drafts = variantSetupsOf(variants)
    const board = await eventSlotOperations.readBoard.internalCall({ params: { variantId: variants[0].id } })
    const changed = withPlacesOfSlots({ ...drafts[0], ...scheduleOf(3) })
    const slots = slotsToPlaceIn(changed, { schedule: variants[0].slotSchedule, board })
    await eventOperations.saveSetup.internalCall({
        params: { id: eventId },
        data: {
            variants: [
                { ...changed, slotPlacing: slotPlacingSetupOf({ removeEveryone: true, chosen: [] }, board, slots) },
                ...drafts.slice(1),
            ],
        },
    })
}

function register(eventId: number, user: UserFiltered, slotId?: number, variantId?: number) {
    return eventRegistrationOperations.create.internalCall({ params: { eventId, userId: user.id, slotId, variantId } })
}

function pay(eventId: number, user: UserFiltered) {
    return eventRegistrationOperations.createPayment.internalCall({
        params: { userId: user.id, paidById: user.id, eventId, amountFromBalance: PRICE },
        data: {},
    })
}

function ask(user: UserFiltered, registrationId: number, reason = '', toldDots = 0) {
    return eventDeregistrationOperations.request({
        params: { registrationId, toldDots },
        data: { reason },
        session: testSession({ user }),
    })
}

function approve(requestId: number, dots = 0, message?: AnswerMessage) {
    return eventDeregistrationOperations.approve({
        params: { requestId, decidedById: administrator.id },
        data: { dots, message },
        session: asAdministrator,
    })
}

function deny(requestId: number, message?: AnswerMessage) {
    return eventDeregistrationOperations.denyWithMessage({
        params: { requestId, decidedById: administrator.id },
        data: { message },
        session: asAdministrator,
    })
}

function takeAttendance(registrationId: number, tx?: Prisma.TransactionClient) {
    return eventRegistrationOperations.setAttendance.internalCall({
        prisma: tx,
        params: { registrationId, registeredById: administrator.id },
        data: { attended: true },
    })
}

function requestOf(registrationId: number) {
    return prisma.eventDeregistrationRequest.findUniqueOrThrow({ where: { registrationId } })
}

/** Closes registration to an event that starts in half a day, so that giving a place up is late. */
async function makeLate(eventId: number) {
    await prisma.event.update({ where: { id: eventId }, data: { eventStart: new Date(Date.now() + 12 * HOUR) } })
    await prisma.eventVariant.updateMany({ where: { eventId }, data: { registrationEnd: new Date(Date.now() - MINUTE) } })
}

async function dotsToldOf(eventId: number, user: UserFiltered) {
    const own = await eventRegistrationOperations.readOfUser({
        params: { eventId, userId: user.id },
        session: testSession({ user }),
    })
    return own?.deregistrationDots
}

async function dotsSuggestedAt(eventId: number) {
    const open = await eventDeregistrationOperations.readOpenOfEvent({ params: { eventId }, session: asAdministrator })
    return open.map(request => request.suggestedDots)
}

function dotsOf(user: UserFiltered) {
    return prisma.dot.findMany({
        where: { userId: user.id },
        select: { value: true, reason: true, accuserId: true, eventId: true, eventReason: true },
    })
}

function mails() {
    return sentMail.mock.calls.map(([{ to, subject, html }]) => ({ to, subject, html }))
}

async function balanceOf(user: UserFiltered) {
    return (await ledgerAccountOperations.calculateBalance.internalCall({ params: { userId: user.id } })).amount
}

/** Runs them all once each waits for the lock of the event. */
async function atOnce(eventId: number, runs: (() => Promise<unknown>)[]) {
    const { settling } = await prisma.$transaction(async tx => {
        await lockEvent(tx, eventId)
        const started = Promise.allSettled(runs.map(run => run()))
        await queriesWaitForALock(runs.length)
        return { settling: started }
    }, { timeout: 20_000 })
    return await settling
}
