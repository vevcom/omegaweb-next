import { Session } from '@/auth/session/Session'
import { joinTexts } from '@/lib/languages'
import { Smorekopp } from '@/services/error'
import { texts as eventTexts } from '@/services/events/texts'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { eventVariantOperations } from '@/services/events/variants/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { userOperations } from '@/services/users/operations'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { Data } from '@/services/serviceOperation'

const HOUR = 60 * 60 * 1000
const creator = Session.fromJsObject({ user: null, permissions: ['EVENT_CREATE'], memberships: [] })

let committeeId: number
let groupId: number

beforeAll(async () => {
    const committee = await prisma.committee.create({
        data: {
            name: 'Publishing committee',
            shortName: 'publishing',
            group: { create: { groupType: 'COMMITTEE', order: 1 } },
            committeeArticle: { create: { name: 'publishing', coverImage: { create: {} } } },
            paragraph: { create: {} },
        },
    })
    committeeId = committee.id
    groupId = committee.groupId
})

const createDraft = (name: string) => eventOperations.create({
    params: {},
    data: { kind: 'ORDINARY', name, hostedByCommitteeId: committeeId },
    session: creator,
})

const setPublished = (id: number, published = true) => eventOperations.setPublished.internalCall({
    params: { id },
    data: { published },
})

const fillIn = (id: number) => eventOperations.saveSetup.internalCall({
    params: { id },
    data: {
        location: 'Lophtet',
        eventStart: new Date(Date.now() + 24 * HOUR),
        eventEnd: new Date(Date.now() + 26 * HOUR),
    },
})

describe('creating an event from a name', () => {
    test('makes a draft the host committee administrates', async () => {
        const event = await createDraft('Bare et navn')

        const stored = await prisma.event.findUniqueOrThrow({
            where: { id: event.id },
            include: {
                visibilityAdmin: { include: { requirements: { include: { conditions: true } } } },
                variants: true,
            },
        })
        expect(stored).toMatchObject({ published: false, location: null, canBeViewedBy: 'ALL', variants: [] })
        expect(stored.visibilityAdmin.requirements.map(requirement => requirement.conditions.map(condition => (
            condition.groupId
        )))).toEqual([[groupId]])
    })

    test('works from what the form sends, where no host is null', async () => {
        await expect(eventOperations.create({
            params: {},
            data: { kind: 'ORDINARY', name: 'Fra skjemaet', hostedByCommitteeId: committeeId, tagIds: [] },
            session: creator,
        })).resolves.toMatchObject({ name: 'Fra skjemaet', hostedByCommitteeId: committeeId, waitingList: false })
        await expect(eventOperations.create({
            params: {},
            data: { kind: 'ORDINARY', name: 'Ingen komité', hostedByCommitteeId: null },
            session: creator,
        })).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: eventTexts.chooseHostOrAdministrators }],
        })
    })

    test('takes EVENT_CREATE or EVENT_ADMIN', async () => {
        const data: Data<typeof eventOperations.create> = {
            kind: 'ORDINARY',
            name: 'Med rettighet',
            hostedByCommitteeId: committeeId,
        }
        const holding = (permissions: ('EVENT_ADMIN' | 'EVENT_CREATE')[]) => Session.fromJsObject({
            user: null,
            permissions,
            memberships: [],
        })

        await expect(eventOperations.create({ params: {}, data, session: holding([]) })).rejects.toThrow(Smorekopp)
        await expect(eventOperations.create({ params: {}, data, session: holding(['EVENT_ADMIN']) }))
            .resolves.toMatchObject({ name: 'Med rettighet' })
    })

    test('stays on the list of current events', async () => {
        const event = await createDraft('Utkast i listen')

        expect(event.eventEnd.getTime()).toBeGreaterThan(Date.now())
    })

    test('is refused with no user or host to administrate it', async () => {
        await expect(eventOperations.create({
            params: {},
            data: { kind: 'ORDINARY', name: 'Ingen admin' },
            session: creator,
        })).rejects.toThrow(Smorekopp)
    })
})

describe('a draft with no host', () => {
    async function createByUser(username: string) {
        const user = await userOperations.create.internalCall({
            data: {
                email: `${username}@omega.ntnu.no`,
                firstname: 'Test',
                lastname: 'Testesen',
                username,
                emailVerified: new Date().toISOString(),
            },
        })
        const session = Session.fromJsObject({ user, permissions: ['EVENT_CREATE'], memberships: [] })
        const event = await eventOperations.create({
            params: { createdById: user.id },
            data: { kind: 'ORDINARY', name: 'Uten vert' },
            session,
        })
        return { event, session, user }
    }

    test('cannot name someone else as its creator', async () => {
        const { session } = await createByUser('draftimpostor')
        const { user: victim } = await createByUser('draftvictim')

        await expect(eventOperations.create({
            params: { createdById: victim.id },
            data: { kind: 'ORDINARY', name: 'I andres navn' },
            session,
        })).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
    })

    test('is its creator\'s alone', async () => {
        const { event, session } = await createByUser('draftcreator')
        const { session: other } = await createByUser('draftother')

        await expect(eventOperations.saveSetup({ params: { id: event.id }, data: { name: 'Nytt navn' }, session }))
            .resolves.toMatchObject({ name: 'Nytt navn' })
        await expect(eventOperations.saveSetup({ params: { id: event.id }, data: { name: 'Ikke mitt' }, session: other }))
            .rejects.toThrow(Smorekopp)
        await expect(eventOperations.read({ params: { id: event.id }, session: other })).rejects.toThrow(Smorekopp)
    })

    test('is deleted by its creator alone', async () => {
        const { event, session } = await createByUser('draftdeleter')
        const { session: other } = await createByUser('draftnondeleter')

        await expect(eventOperations.destroy({ params: { id: event.id }, session: other }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        await expect(eventOperations.destroy({ params: { id: event.id }, session: Session.empty() }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        await eventOperations.destroy({ params: { id: event.id }, session })
        await expect(prisma.event.findUnique({ where: { id: event.id } })).resolves.toBeNull()
    })

    test('stays on its creator\'s list of events', async () => {
        const { event, session } = await createByUser('draftlister')

        const listed = await eventOperations.readManyCurrent({ params: { tags: null, kinds: ['ORDINARY'] }, session })

        expect(listed.map(current => current.id)).toContain(event.id)
    })

    test('cannot be published until someone administrates it', async () => {
        const { event } = await createByUser('draftnoadmin')
        await fillIn(event.id)

        await expect(setPublished(event.id)).rejects.toThrow('BAD PARAMETERS')
    })

    test('is taken over by a host chosen later, and left to them even when unpublished again', async () => {
        const { event, session } = await createByUser('draftadopted')
        await fillIn(event.id)

        await eventOperations.saveSetup({ params: { id: event.id }, data: { hostedByCommitteeId: committeeId }, session })
        await expect(setPublished(event.id)).resolves.toMatchObject({ published: true })

        await expect(eventOperations.saveSetup({ params: { id: event.id }, data: { name: 'For sent' }, session }))
            .rejects.toThrow(Smorekopp)

        await setPublished(event.id, false)
        await expect(eventOperations.saveSetup({ params: { id: event.id }, data: { name: 'Tilbake' }, session }))
            .rejects.toThrow(Smorekopp)
        const listed = await eventOperations.readManyCurrent({ params: { tags: null, kinds: ['ORDINARY'] }, session })
        expect(listed.map(current => current.id)).not.toContain(event.id)
    })
})

describe('publishing', () => {
    test('is refused until the time and place are set', async () => {
        const event = await createDraft('Mangler ting')

        await expect(setPublished(event.id)).rejects.toThrow('BAD PARAMETERS')

        await fillIn(event.id)
        await expect(setPublished(event.id)).resolves.toMatchObject({ published: true })
    })

    test('is refused with what the soft check of the stored event finds missing, and not for its warnings', async () => {
        const event = await createDraft('Bare advarsler')

        await expect(setPublished(event.id)).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: joinTexts([eventTexts.timeMissing, eventTexts.locationMissing], ' ') }],
        })

        await fillIn(event.id)
        await eventVariantOperations.internal.create.internalCall({
            params: { eventId: event.id },
            data: {
                name: 'Sen påmelding',
                registrationStart: new Date(Date.now() - HOUR),
                registrationEnd: new Date(Date.now() + 30 * HOUR),
            },
        })
        await expect(setPublished(event.id)).resolves.toMatchObject({ published: true })
    })

    test('is refused for a paid event without an account', async () => {
        const event = await createDraft('Betalt uten konto')
        await fillIn(event.id)
        await eventVariantOperations.internal.create.internalCall({
            params: { eventId: event.id },
            data: {
                name: 'Betalt',
                registrationStart: new Date(Date.now() - HOUR),
                registrationEnd: new Date(Date.now() + HOUR),
                takesPayment: true,
                price: 5000,
                paymentStart: new Date(Date.now() - HOUR),
                paymentEnd: new Date(Date.now() + HOUR),
            },
        })

        await expect(setPublished(event.id)).rejects.toThrow('BAD PARAMETERS')

        const account = await ledgerAccountOperations.create.internalCall({
            data: { name: 'publishing', groupIds: [groupId] },
        })
        await prisma.event.update({ where: { id: event.id }, data: { ledgerAccountId: account.id } })
        await expect(setPublished(event.id)).resolves.toMatchObject({ published: true })
    })

    test('an emptied place counts as unset', async () => {
        const event = await createDraft('Sted fjernes')
        await fillIn(event.id)
        await eventOperations.saveSetup.internalCall({ params: { id: event.id }, data: { location: '' } })

        await expect(setPublished(event.id)).rejects.toThrow('BAD PARAMETERS')
    })

    test.each([
        ['ORDINARY', '/events/'],
        ['COMPANY_PRESENTATION', '/career/company-presentations/'],
        ['SPEED_INTERVIEW', '/career/speed-interviews/'],
    ] as const)('tells of a %s event with a link to the pages of its kind', async (kind, pages) => {
        const event = await eventOperations.create({
            params: {},
            data: { name: `Lenket ${kind}`, kind, hostedByCommitteeId: committeeId },
            session: creator,
        })
        await fillIn(event.id)
        const notificationsOff = process.env.NOTIFICATIONS_OFF
        Reflect.deleteProperty(process.env, 'NOTIFICATIONS_OFF')
        try {
            await setPublished(event.id)
        } finally {
            if (notificationsOff !== undefined) process.env.NOTIFICATIONS_OFF = notificationsOff
        }

        const notification = await prisma.notification.findFirstOrThrow({
            where: { channelId: event.notificationChannelId },
        })
        expect(notification.url).toMatch(new RegExp(`^${pages}lenket-`))
        await prisma.notification.delete({ where: { id: notification.id } })
    })

    test('can always be taken back', async () => {
        const event = await createDraft('Avpubliseres')
        await fillIn(event.id)
        await setPublished(event.id)
        await prisma.event.update({ where: { id: event.id }, data: { location: null } })

        await expect(setPublished(event.id, false)).resolves.toMatchObject({ published: false })
    })
})
