import { recordSentMail, refusedWith } from 'tests/utils'
import { createPlacesEvent } from 'tests/variantPlaces'
import { eventNotificationOperations } from '@/services/events/notifications/operations'
import { afterAll, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { SeededVariant } from 'tests/variantPlaces'

/**
 * What one pass over a variant does to each registration, whatever change it follows. The rows are written as
 * they may be left by a change, and the pass is run on them as a change runs it.
 */

const notifySpy = jest.spyOn(eventNotificationOperations.internal.createInfoNotification, 'internalCall')
let event: Awaited<ReturnType<typeof createPlacesEvent>>
let sentMail: ReturnType<typeof recordSentMail>

beforeAll(async () => {
    event = await createPlacesEvent('variant-places')
})

beforeEach(() => {
    notifySpy.mockReset()
    notifySpy.mockResolvedValue({ notification: null })
    sentMail = recordSentMail()
})

afterAll(() => notifySpy.mockRestore())

describe('quotas filled in order', () => {
    test('take from the quotas after them, then from the waiting list, each in queue order', async () => {
        const { fixPlaces, places } = await event.seed({
            quotas: [{ places: 2 }, { places: 1 }, { places: 1 }],
            registrations: [
                { who: 'other1' },
                { who: 'other2', quota: 2 },
                { who: 'member1', quota: 1 },
                { who: 'member2' },
                { who: 'member3' },
            ],
        })

        expect(await fixPlaces()).toEqual(['other1', 'member2'])

        expect(await places()).toEqual([
            'other1: quota 1',
            'other2: quota 0',
            'member1: quota 0',
            'member2: quota 2',
            'member3: waits',
        ])
    })

    test('take from the quota nearest after them, before those who queued earlier in one further down', async () => {
        const { fixPlaces, places } = await event.seed({
            quotas: [{ places: 1 }, { places: 1 }, { places: 1 }],
            registrations: [{ who: 'other1' }, { who: 'other2', quota: 2 }, { who: 'member1', quota: 1 }],
        })

        expect(await fixPlaces()).toEqual(['other1'])

        expect(await places()).toEqual(['other1: quota 2', 'other2: quota 1', 'member1: quota 0'])
    })

    test('go past those who do not pass them, who get a place in a quota they pass', async () => {
        const { fixPlaces, places } = await event.seed({
            quotas: [{ places: 1, onlyMembers: true }, { places: 1 }],
            registrations: [{ who: 'guest1' }, { who: 'other1' }, { who: 'member1' }],
        })

        expect(await fixPlaces()).toEqual(['member1', 'guest1'])

        expect(await places()).toEqual(['guest1: quota 1', 'other1: waits', 'member1: quota 0'])
    })

    test('take the one made first of two who queued at the same time', async () => {
        const { fixPlaces } = await event.seed({
            quotas: [{ places: 1 }],
            registrations: [{ who: 'other2', queuedAtMinute: 5 }, { who: 'other1', queuedAtMinute: 5 }],
        })

        expect(await fixPlaces()).toEqual(['other2'])
    })
})

test('one let in earlier who moves up to a quota before theirs keeps the time they were let in', async () => {
    const letInAt = new Date('2026-02-01T12:00:00Z')
    const { fixPlaces, places, promotedAt } = await event.seed({
        quotas: [{ places: 1 }, { places: 1 }],
        registrations: [{ who: 'other1', quota: 1, promotedAt: letInAt }],
    })

    expect(await fixPlaces()).toEqual([])

    expect(await places()).toEqual(['other1: quota 0'])
    expect(await promotedAt('other1')).toEqual(letInAt)
})

describe('a quota with more members than places', () => {
    test('gives up its last ones who have not paid, who wait at their turn in the queue', async () => {
        const { fixPlaces, places, promotedAt } = await event.seed({
            quotas: [{ places: 1 }, { places: 1, onlyMembers: true }],
            registrations: [
                { who: 'other1', quota: 0 },
                { who: 'other2', quota: 0 },
                { who: 'member1' },
                { who: 'other3', quota: 0, paid: true },
            ],
        })

        expect(await fixPlaces()).toEqual(['member1'])

        expect(await places()).toEqual([
            'other1: waits',
            'other2: waits',
            'member1: quota 1',
            'other3: quota 0',
        ])
        expect(await promotedAt('other1')).toBeNull()
    })

    test('gives them to a quota after it with a place, before those who queued later, and tells them nothing', async () => {
        const { fixPlaces, places, promotedAt } = await event.seed({
            quotas: [{ places: 1 }, { places: 1 }],
            slots: 2,
            registrations: [
                { who: 'other1', quota: 0, slot: 1 },
                { who: 'other2', quota: 0, slot: 0 },
                { who: 'other3' },
            ],
        })

        expect(await fixPlaces()).toEqual([])

        expect(await places()).toEqual(['other1: quota 0, slot 1', 'other2: quota 1, slot 0', 'other3: waits'])
        expect(await promotedAt('other2')).toBeNull()
    })

    test('is refused when more have paid than its places, and no one is moved', async () => {
        const { fixPlaces, places } = await event.seed({
            quotas: [{ places: 2 }, { places: 1 }],
            registrations: [
                { who: 'other1' },
                { who: 'other2', quota: 1, paid: true },
                { who: 'other3', quota: 1, paid: true },
            ],
        })

        await expect(fixPlaces()).rejects.toMatchObject(refusedWith(
            'Flere har betalt for plassen sin i kvoten enn plassene den får. Flytt eller meld av noen av dem først.'
        ))

        expect(await places()).toEqual(['other1: waits', 'other2: quota 1', 'other3: quota 1'])
    })
})

describe('the slots of a variant', () => {
    test('go to those seated without one: those freed by the change or the pass first', async () => {
        const { fixPlaces, places } = await event.seed({
            quotas: [{ places: 1, onlyMembers: true }, { places: 4 }],
            slots: 5,
            registrations: [
                { who: 'member1', quota: 0, slot: 1, paid: true },
                { who: 'member2', quota: 1, slot: 4 },
                { who: 'other1' },
                { who: 'other2' },
                { who: 'other3' },
                { who: 'other4', quota: 0, slot: 2, queuedAtMinute: 9 },
            ],
        })

        expect(await fixPlaces({ freedSlot: 3 })).toEqual(['other1: slot 2', 'other2: slot 3', 'other3: slot 0'])

        expect(await places()).toEqual([
            'member1: quota 0, slot 1',
            'member2: quota 1, slot 4',
            'other1: quota 1, slot 2',
            'other2: quota 1, slot 3',
            'other3: quota 1, slot 0',
            'other4: waits',
        ])
    })

    test('are fewer than the places, and then no one waiting is seated without one, while quotas still fill', async () => {
        const { fixPlaces, places } = await event.seed({
            quotas: [{ places: 2 }, { places: 2 }],
            slots: 2,
            registrations: [{ who: 'other1' }, { who: 'other2', quota: 1, slot: 0 }, { who: 'other3' }],
        })

        expect(await fixPlaces()).toEqual(['other1: slot 1'])

        expect(await places()).toEqual(['other1: quota 0, slot 1', 'other2: quota 0, slot 0', 'other3: waits'])
    })

    test('are given to one with a place and none, and the picked one to the one joining', async () => {
        const { fixPlaces, places, promotedAt } = await event.seed({
            quotas: [{ places: 3 }],
            slots: 3,
            registrations: [{ who: 'other1', quota: 0 }, { who: 'other2' }],
        })

        expect(await fixPlaces({ joining: { who: 'other2', slot: 0 } })).toEqual([])

        expect(await places()).toEqual(['other1: quota 0, slot 1', 'other2: quota 0, slot 0'])
        expect(await promotedAt('other2')).toBeNull()
    })
})

describe('a seat required on a linked event', () => {
    test('holds back those who wait without one, but no guest and no one with a place', async () => {
        const { fixPlaces, places } = await event.seed({
            quotas: [{ places: 1 }, { places: 1 }, { places: 2 }],
            linkedEventSeats: ['other2'],
            registrations: [
                { who: 'other1' },
                { who: 'member1', quota: 0 },
                { who: 'member2', quota: 0 },
                { who: 'other2' },
                { who: 'guest1' },
            ],
        })

        expect(await fixPlaces()).toEqual(['other2', 'guest1'])

        expect(await places()).toEqual([
            'other1: waits',
            'member1: quota 0',
            'member2: quota 1',
            'other2: quota 2',
            'guest1: quota 2',
        ])
    })
})

describe('those taken off the waiting list', () => {
    const joiningAndWaiting: SeededVariant = {
        quotas: [{ places: 1 }, { places: 3 }],
        registrations: [
            { who: 'other1', quota: 1 },
            { who: 'other2' },
            { who: 'guest1' },
            { who: 'other3' },
        ],
        waitingInOtherVariant: ['other1', 'other2', 'other3', 'other4'],
    }

    test('are told once each, but for the one joining, and wait in no other variant', async () => {
        const { fixPlaces, promotedAt, waitingInOtherVariant } = await event.seed(joiningAndWaiting)

        expect(await fixPlaces({ joining: { who: 'other3', slot: null } })).toEqual(['other2', 'guest1'])

        expect(notifySpy.mock.calls.map(([call]) => call.data.audience))
            .toEqual([{ userIds: [event.userIdOf('other2')] }])
        expect(sentMail.mock.calls.map(([mail]) => mail.to)).toEqual(['guest1@example.com'])
        expect(await waitingInOtherVariant()).toEqual(['other1', 'other4'])
        expect(await promotedAt('other2')).toBeInstanceOf(Date)
        expect(await promotedAt('guest1')).toBeInstanceOf(Date)
        expect(await promotedAt('other1')).toBeNull()
        expect(await promotedAt('other3')).toBeNull()
    })

    test('still wait in the other variants of an event that allows several', async () => {
        const { fixPlaces, waitingInOtherVariant } = await event.seed({
            ...joiningAndWaiting,
            allowsSeveralVariants: true,
        })

        await fixPlaces()

        expect(await waitingInOtherVariant()).toEqual(['other1', 'other2', 'other3', 'other4'])
    })

    test('are no one the next time the pass runs, which then changes nothing', async () => {
        const { fixPlaces, places } = await event.seed({
            quotas: [{ places: 1 }, { places: 1 }],
            slots: 2,
            registrations: [{ who: 'other1' }, { who: 'other2' }, { who: 'other3' }],
        })
        await fixPlaces()
        const placed = await places()
        notifySpy.mockClear()

        expect(await fixPlaces()).toEqual([])

        expect(await places()).toEqual(placed)
        expect(notifySpy).not.toHaveBeenCalled()
    })
})
