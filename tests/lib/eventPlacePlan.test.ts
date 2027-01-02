import { activeMembersOf, refusedWith } from 'tests/utils'
import { planPlaces } from '@/services/events/registration/placePlan'
import { describe, expect, test } from '@jest/globals'
import type { VariantPlaces } from '@/services/events/registration/placePlan'

type Registration = VariantPlaces['registrationsInQueueOrder'][number]
type Quota = VariantPlaces['quotas'][number]

const MEMBERS = 7
const FIRST_QUOTA = 100
const SECOND_QUOTA = 200
const membership = { groupId: MEMBERS, order: 105, active: true, admin: false }

/** Registration 1 is of user 11, 2 of user 12, and so on. */
const waiting = (id: number, changes: Partial<Registration> = {}): Registration => ({
    id,
    userId: 10 + id,
    contact: null,
    memberships: [],
    state: 'WAITING_LIST',
    quotaId: null,
    slotId: null,
    paid: false,
    ...changes,
})
const seated = (id: number, quotaId: number, changes: Partial<Registration> = {}) => (
    waiting(id, { state: 'IN_QUOTA', quotaId, ...changes })
)
const forEveryone = (id: number, places: number): Quota => ({ id, places, visibility: { requirements: [] } })
const forMembers = (id: number, places: number): Quota => (
    { id, places, visibility: { requirements: [{ conditions: [activeMembersOf(MEMBERS)] }] } }
)
const timesOf = (id: number) => ({ start: new Date(id * 600_000), end: new Date((id + 1) * 600_000) })

const list = (quotas: Quota[], registrationsInQueueOrder: Registration[]): VariantPlaces => (
    { registrationType: 'LIST', slots: [], quotas, registrationsInQueueOrder, seatHolders: null }
)
const slotted = (slotIds: number[], quotas: Quota[], registrations: Registration[]): VariantPlaces => ({
    ...list(quotas, registrations),
    registrationType: 'SLOTTED',
    slots: slotIds.map(id => ({ id, ...timesOf(id) })),
})

const nothing = { sentToWaitingList: [], seated: [], slotsGiven: [], usersLetIn: [], promoted: [] }

describe('the plan for the places of a variant', () => {
    test('says who is sent back, seated, given a slot, let in and told', () => {
        const variant = slotted([1, 2, 3], [forMembers(FIRST_QUOTA, 1), forEveryone(SECOND_QUOTA, 2)], [
            seated(1, SECOND_QUOTA, { slotId: 1, memberships: [membership] }),
            waiting(2),
            waiting(3, { userId: null, contact: { email: 'guest@example.com' } }),
            seated(4, FIRST_QUOTA, { slotId: 2 }),
            seated(5, FIRST_QUOTA, { slotId: 3 }),
        ])
        const moreEvicted = { ...variant, quotas: [forMembers(FIRST_QUOTA, 0), forEveryone(SECOND_QUOTA, 3)] }

        expect(planPlaces(variant)).toEqual({
            ...nothing,
            sentToWaitingList: [5],
            seated: [{ registrationId: 2, quotaId: SECOND_QUOTA, promoted: true }],
            slotsGiven: [{ registrationId: 2, slotId: 3 }],
            usersLetIn: [12],
            promoted: [{ id: 2, userId: 12, contact: null, slot: timesOf(3) }],
        })
        expect(planPlaces(moreEvicted)).toEqual({
            sentToWaitingList: [4, 5],
            seated: [
                { registrationId: 2, quotaId: SECOND_QUOTA, promoted: true },
                { registrationId: 3, quotaId: SECOND_QUOTA, promoted: true },
            ],
            slotsGiven: [{ registrationId: 2, slotId: 2 }, { registrationId: 3, slotId: 3 }],
            usersLetIn: [12],
            promoted: [
                { id: 2, userId: 12, contact: null, slot: timesOf(2) },
                { id: 3, userId: null, contact: { email: 'guest@example.com' }, slot: timesOf(3) },
            ],
        })
    })

    test('is nothing when every quota is full, and when no one waiting passes one', () => {
        expect(planPlaces(list([forEveryone(FIRST_QUOTA, 1)], [seated(1, FIRST_QUOTA), waiting(2)]))).toEqual(nothing)
        expect(planPlaces(list([forMembers(FIRST_QUOTA, 1)], [waiting(1), waiting(2)]))).toEqual(nothing)
    })

    test('moves one up without letting them in, and gives the place they left on', () => {
        const variant = list([forEveryone(FIRST_QUOTA, 1), forEveryone(SECOND_QUOTA, 1)], [
            waiting(1),
            seated(2, SECOND_QUOTA),
        ])

        expect(planPlaces(variant)).toEqual({
            ...nothing,
            seated: [
                { registrationId: 2, quotaId: FIRST_QUOTA, promoted: false },
                { registrationId: 1, quotaId: SECOND_QUOTA, promoted: true },
            ],
            usersLetIn: [11],
            promoted: [{ id: 1, userId: 11, contact: null, slot: null }],
        })
    })

    test('seats one a quota gives up in a quota after it, where they keep their slot and need no seat elsewhere', () => {
        const variant = slotted([1, 2], [forEveryone(FIRST_QUOTA, 1), forEveryone(SECOND_QUOTA, 1)], [
            seated(1, FIRST_QUOTA, { slotId: 1 }),
            seated(2, FIRST_QUOTA, { slotId: 2 }),
        ])

        expect(planPlaces({ ...variant, seatHolders: new Set() })).toEqual({
            ...nothing,
            seated: [{ registrationId: 2, quotaId: SECOND_QUOTA, promoted: false }],
        })
    })

    test('lets the one joining in without telling them', () => {
        const variant = slotted([1, 2], [forEveryone(FIRST_QUOTA, 2)], [waiting(1), waiting(2)])

        expect(planPlaces(variant, { joining: { id: 2, slotId: 1 } })).toEqual({
            ...nothing,
            seated: [
                { registrationId: 1, quotaId: FIRST_QUOTA, promoted: true },
                { registrationId: 2, quotaId: FIRST_QUOTA, promoted: false },
            ],
            slotsGiven: [{ registrationId: 2, slotId: 1 }, { registrationId: 1, slotId: 2 }],
            usersLetIn: [11, 12],
            promoted: [{ id: 1, userId: 11, contact: null, slot: timesOf(2) }],
        })
    })

    test('lets no one in where more are seated than there are slots, but still moves them up', () => {
        const variant = slotted([1], [forEveryone(FIRST_QUOTA, 2), forEveryone(SECOND_QUOTA, 3)], [
            waiting(1),
            seated(2, SECOND_QUOTA, { slotId: 1 }),
            seated(3, SECOND_QUOTA),
            seated(4, SECOND_QUOTA),
            waiting(5),
            waiting(6),
            waiting(7),
        ])

        expect(planPlaces(variant)).toEqual({
            ...nothing,
            seated: [
                { registrationId: 2, quotaId: FIRST_QUOTA, promoted: false },
                { registrationId: 3, quotaId: FIRST_QUOTA, promoted: false },
            ],
        })
    })

    test('counts the slots across the quotas', () => {
        const variant = slotted([1, 2], [forEveryone(FIRST_QUOTA, 1), forEveryone(SECOND_QUOTA, 2)], [
            waiting(1),
            waiting(2),
            waiting(3),
        ])

        expect(planPlaces(variant).seated.map(({ registrationId }) => registrationId)).toEqual([1, 2])
    })

    test('goes past a user without the seat required on a linked event, but not a guest', () => {
        const variant = list([forEveryone(FIRST_QUOTA, 2)], [waiting(1), waiting(2), waiting(3, { userId: null })])

        expect(planPlaces({ ...variant, seatHolders: new Set([12]) }).promoted.map(({ id }) => id)).toEqual([2, 3])
    })

    test('is refused when more have paid than the places of their quota', () => {
        const paid = [seated(1, FIRST_QUOTA, { paid: true }), seated(2, FIRST_QUOTA, { paid: true })]

        expect(() => planPlaces(list([forEveryone(FIRST_QUOTA, 1)], paid))).toThrow(expect.objectContaining(refusedWith(
            'Flere har betalt for plassen sin i kvoten enn plassene den får. Flytt eller meld av noen av dem først.'
        )))
    })
})
