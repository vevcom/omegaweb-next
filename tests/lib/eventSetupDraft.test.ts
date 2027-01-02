import {
    eventSetupCheckedOf,
    newQuotaSetup,
    newVariantSetup,
    placementsIn,
    slotPlacingSetupOf,
    slotsOfSetup,
    slotsToPlaceIn,
    variantSetupsOf,
    withPlacesOfSlots,
} from '@/services/events/setupDraft'
import { eventSetupChecks } from '@/services/events/setupChecks'
import { defaultSlotSchedule, slotScheduleSetupOf } from '@/services/events/slots/schedule'
import { softIssuesOf } from '@/services/softCheck'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventOperations } from '@/services/events/operations'
import { parseData } from '@/services/parseData'
import { activeMembersOf } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import type { SlotBoard, SlotPlacingSetup } from '@/services/events/slots/types'
import type { EventVariantExpanded } from '@/services/events/variants/types'

const opens = new Date('2026-11-20T10:00:00.000Z')
const closes = new Date('2026-11-25T10:00:00.000Z')

/** A saved variant as the event's page reads it, in what the form takes from it. */
const saved = (id: number, quotaIds: number[]): EventVariantExpanded => ({
    id,
    order: 0,
    name: `Variant ${id}`,
    description: null,
    registrationType: 'LIST',
    registrationStart: opens,
    registrationEnd: closes,
    takesPayment: true,
    price: 15000,
    paymentStart: opens,
    paymentEnd: null,
    requeueUnpaidRegistrations: false,
    slotSchedule: null,
    takesRegistration: true,
    places: 5 * quotaIds.length,
    numOfRegistrations: 1,
    numOnWaitingList: 0,
    quotas: quotaIds.map((quotaId, order) => ({
        id: quotaId,
        order,
        name: `Kvote ${quotaId}`,
        places: 5,
        visibilityId: quotaId,
        numOfRegistrations: 1,
        visibility: { requirements: [{ conditions: [activeMembersOf(4)] }] },
    })),
})

const clientSchema = eventCapabilities.saveSetup.data

describe('the values of the setup form', () => {
    test('are parsed the same in the browser and by the operation', () => {
        const values = {
            name: 'Julebord',
            eventStart: opens,
            eventEnd: closes,
            hostedByCommitteeId: null,
            tagIds: [2],
            waitingList: true,
            variants: variantSetupsOf([saved(7, [3, 4])]),
            ledgerAccountSelection: null,
            basedOnUpdatedAt: opens,
        }

        const inBrowser = parseData(clientSchema, values)
        expect(parsedByOperation(values)).toEqual(inBrowser)
        expect(inBrowser.data).toMatchObject({ ledgerAccountSelection: undefined, variants: [{ id: 7, price: 15000 }] })
    })

    test('refuse a row at the path of its field, in the browser and by the operation', () => {
        const [variant] = variantSetupsOf([saved(7, [3])])
        const values = { variants: [{ ...variant, quotas: [{ ...variant.quotas[0], places: undefined }] }] }

        const issuesOf = (result: ReturnType<typeof parseData>) => result.error?.issues.map(issue => [
            issue.path.join('.'), issue.message,
        ])
        expect(issuesOf(parseData(clientSchema, values)))
            .toEqual([['variants.0.quotas.0.places', 'Antall plasser må fylles ut']])
        expect(issuesOf(parsedByOperation(values))).toEqual(issuesOf(parseData(clientSchema, values)))
    })

    test('start from a saved variant with its price in kroner, and offer its registration period to pay in', () => {
        const [paid] = variantSetupsOf([saved(7, [3])])
        expect(paid).toMatchObject({ id: 7, price: 150, paymentStart: opens, paymentEnd: undefined })
        expect(paid.quotas).toEqual([{
            id: 3, name: 'Kvote 3', places: 5, visibilityRequirements: [{ conditions: [activeMembersOf(4)] }],
        }])

        const [unpaid] = variantSetupsOf([{ ...saved(8, [3]), takesPayment: false, price: null, paymentStart: null }])
        expect(unpaid).toMatchObject({ price: undefined, paymentStart: opens, paymentEnd: closes })
    })

    test('save a variant that takes no payment without a price or a payment period', () => {
        const [unpaid] = variantSetupsOf([{ ...saved(8, [3]), takesPayment: false }])
        expect(parseData(clientSchema, { variants: [unpaid] }).data?.variants?.[0]).toMatchObject({
            takesPayment: false, price: undefined, paymentStart: undefined, paymentEnd: undefined,
        })
    })

    test('give a new variant the period of the one it is made like, and its first quota\'s requirements', () => {
        const [like] = variantSetupsOf([saved(7, [3])])
        const added = newVariantSetup('Ny', closes, like)

        expect(added).toMatchObject({ registrationStart: opens, registrationEnd: closes, takesPayment: false })
        expect(added.quotas).toEqual([newQuotaSetup('Påmelding', [{ conditions: [activeMembersOf(4)] }])])
    })
})

describe('the values of a slotted variant', () => {
    const schedule = defaultSlotSchedule(opens)
    const slotted = (quotaIds: number[]) => variantSetupsOf([
        { ...saved(7, quotaIds), takesPayment: false, registrationType: 'SLOTTED', slotSchedule: schedule },
    ])[0]
    const parsedVariant = (variant: ReturnType<typeof slotted>) => parseData(clientSchema, { variants: [variant] })

    test('are its schedule as fields of the variant, which the save takes as the schedule', () => {
        expect(slotted([3])).toMatchObject(slotScheduleSetupOf(schedule))
        expect(parsedVariant(slotted([3])).data?.variants?.[0].slotSchedule).toEqual(schedule)
    })

    test('give no schedule once made a list, while they keep it for being made slotted again', () => {
        const madeList = { ...slotted([3]), registrationType: 'LIST' as const, slotMinutes: null }

        expect(parsedVariant(madeList).data?.variants?.[0].slotSchedule).toBeNull()
        expect(madeList.slotsStart).toEqual(schedule.start)
    })

    test('are refused with an emptied start, at its field', () => {
        const emptied = parsedVariant({ ...slotted([3]), slotsStart: null })
        expect(emptied.error?.issues.map(issue => issue.path.join('.'))).toEqual(['variants.0.slotsStart'])
    })

    test('are refused at their fields when they are no date or no number', () => {
        const { error } = parseData(clientSchema, { variants: [{
            ...slotted([3]),
            slotsStart: 'i dag',
            slotMinutes: 'ti',
            breakMinutes: 'fem',
            totalMinutes: 'to timer',
            longBreakEveryMinutes: 'hver time',
            longBreakMinutes: 'ti',
        }] })

        expect(error?.issues.map(issue => [issue.path.join('.'), issue.message])).toEqual([
            ['variants.0.slotsStart', 'Første tidsluke er ugyldig'],
            ['variants.0.slotMinutes', 'Minuttene må være et tall'],
            ['variants.0.breakMinutes', 'Minuttene må være et tall'],
            ['variants.0.totalMinutes', 'Minuttene må være et tall'],
            ['variants.0.longBreakEveryMinutes', 'Minuttene må være et tall'],
            ['variants.0.longBreakMinutes', 'Minuttene må være et tall'],
        ])
    })

    test('have a place in their one quota for each slot, and leave places shared out over several to be typed', () => {
        const placesOf = (variant: ReturnType<typeof slotted>) => variant.quotas.map(quota => quota.places)

        expect(slotsOfSetup(slotted([3]))).toHaveLength(8)
        expect(placesOf(withPlacesOfSlots(slotted([3])))).toEqual([8])
        expect(placesOf(withPlacesOfSlots(slotted([3, 4])))).toEqual([5, 5])
        expect(placesOf(withPlacesOfSlots(variantSetupsOf([saved(7, [3])])[0]))).toEqual([5])
    })

    test('copied into a new variant keep the schedule and its places, with a start that follows the event', () => {
        const copy = newVariantSetup('Variant 2', closes, slotted([3]))

        expect(copy).toMatchObject({
            registrationType: 'SLOTTED', ...slotScheduleSetupOf(schedule), slotsStartFollows: true,
        })
        expect(copy.quotas.map(quota => quota.places)).toEqual([8])
    })

    test('copied into a new variant are what is typed for each, also what is emptied or not in use', () => {
        const typed = {
            slotsStart: closes,
            slotMinutes: 20,
            breakMinutes: 7,
            totalMinutes: null,
            longBreaks: false,
            longBreakEveryMinutes: 45,
            longBreakMinutes: 15,
        }

        expect(newVariantSetup('Variant 2', closes, { ...slotted([3]), ...typed })).toMatchObject(typed)
    })
})

describe('the placing of those who hold a slot of a slotted variant', () => {
    const minutes = (count: number) => new Date(opens.getTime() + count * 60 * 1000)
    // Three saved slots, as the default schedule gives them, held by 1 and 3, and the second free, and one who waits.
    const board: SlotBoard = {
        slots: [0, 15, 30].map((start, index) => ({
            id: index + 1,
            start: minutes(start),
            end: minutes(start + 10),
            holder: index === 1 ? null : { registrationId: index + 1, name: `Påmeldt ${index + 1}`, paid: false },
        })),
        withoutSlot: [9],
    }
    const scheduleLasting = (totalMinutes: number) => ({ ...defaultSlotSchedule(opens), totalMinutes })
    const savedSlots = { schedule: scheduleLasting(40), board }
    const lasting = (totalMinutes: number) => variantSetupsOf([
        { ...saved(7, [3]), registrationType: 'SLOTTED', slotSchedule: scheduleLasting(totalMinutes) },
    ])[0]
    const startsWhen = (totalMinutes: number, chosen: SlotPlacingSetup['chosen'] = []) => (
        placementsIn(slotsToPlaceIn(lasting(totalMinutes), savedSlots) ?? [], board, chosen)
            .map(({ slotStart }) => slotStart && (slotStart.getTime() - opens.getTime()) / 60000)
    )

    test('is asked for only when the slots are not the saved ones and someone holds one of those', () => {
        const noOne = { slots: board.slots.map(slot => ({ ...slot, holder: null })), withoutSlot: [9] }

        expect(slotsToPlaceIn(lasting(25), savedSlots)).toHaveLength(2)
        expect(slotsToPlaceIn(lasting(40), savedSlots)).toBeNull()
        expect(slotsToPlaceIn(lasting(25), { ...savedSlots, board: noOne })).toBeNull()
        expect(slotsToPlaceIn({ ...lasting(25), registrationType: 'LIST' }, savedSlots)).toBeNull()
        // Saved when the schedule gave other slots than it does now, which the save keeps.
        expect(slotsToPlaceIn(lasting(25), { schedule: scheduleLasting(25), board })).toBeNull()
    })

    test('keeps each in the slot that starts when theirs did, and puts the rest in the earliest left, in order', () => {
        expect(startsWhen(55)).toEqual([0, 30])
        expect(startsWhen(25)).toEqual([0, 15])
        expect(startsWhen(10)).toEqual([0, null])
    })

    test('puts each where it was chosen, while that is one of the slots or the waiting list', () => {
        expect(startsWhen(55, [{ registrationId: 3, slotStart: minutes(0) }])).toEqual([15, 0])
        expect(startsWhen(55, [{ registrationId: 1, slotStart: null }])).toEqual([null, 30])
        expect(startsWhen(55, [{ registrationId: 1, slotStart: minutes(5) }])).toEqual([0, 30])
    })

    test('is what the save takes, and nothing once the variant is made a list', () => {
        const variant = lasting(25)
        const placingSent = (removeEveryone: boolean, changes: Partial<typeof variant> = {}) => {
            const slotPlacing = slotPlacingSetupOf(
                { removeEveryone, chosen: [] }, board, slotsToPlaceIn(variant, savedSlots)
            )
            return parseData(clientSchema, { variants: [{ ...variant, slotPlacing, ...changes }] })
                .data?.variants?.[0].slotPlacing
        }

        expect(placingSent(false)).toEqual({
            removeEveryone: false,
            placements: [{ registrationId: 1, slotStart: minutes(0) }, { registrationId: 3, slotStart: minutes(15) }],
        })
        // Those it knew to remove, holders and those waiting, so that no one who came since is removed.
        expect(placingSent(true)).toEqual({ removeEveryone: true, registrationIds: [1, 3, 9] })
        expect(placingSent(true, { registrationType: 'LIST' })).toBeNull()
    })
})

describe('the setup the soft check of publishing reads', () => {
    const event = {
        location: 'Lophtet',
        eventStart: closes,
        eventEnd: closes,
        canBeViewedBy: 'CAN_REGISTER' as const,
        ledgerAccount: null,
        variants: [saved(7, [3]), { ...saved(8, [4]), places: 0, quotas: [{ ...saved(8, [4]).quotas[0], places: 0 }] }],
    }
    const adminVisibility = { requirements: [{ conditions: [] }] }

    test('is the same of the saved event as of what the form on its page starts from', () => {
        const startsFrom = {
            location: event.location,
            eventStart: event.eventStart,
            eventEnd: event.eventEnd,
            canBeViewedBy: event.canBeViewedBy,
            ledgerAccountSelection: null,
            variants: variantSetupsOf(event.variants),
            adminRequirements: adminVisibility.requirements,
        }
        const found = softIssuesOf(eventSetupChecks, eventSetupCheckedOf(event, adminVisibility))

        expect(found.map(issue => issue.message)).toEqual([
            'Sett når arrangementet starter og slutter.',
            'Velg hvem som kan administrere arrangementet.',
            'Arrangementet tar betaling, men er ikke knyttet til en konto.',
            'Variant 7: Betalingsperioden må settes.',
            'Variant 8: Ingen plasser er satt.',
            'Variant 8: Betalingsperioden må settes.',
        ])
        expect(softIssuesOf(eventSetupChecks, startsFrom)).toEqual(found)
    })

    test('reads the price in kroner, and the account and administrators the form has fields for', () => {
        expect(eventSetupCheckedOf({ ...event, ledgerAccount: { id: 12 } }, adminVisibility)).toMatchObject({
            ledgerAccountSelection: 12,
            adminRequirements: adminVisibility.requirements,
            variants: [{ name: 'Variant 7', price: 150, paymentEnd: undefined, quotas: [{ places: 5 }] }, {}],
        })
    })

    test('counts emptied places as no places', () => {
        const [variant] = variantSetupsOf([saved(7, [3])])
        const variants = [{ ...variant, quotas: [{ ...variant.quotas[0], places: undefined }] }]

        expect(softIssuesOf(eventSetupChecks, { variants }).map(issue => [issue.path.join('.'), issue.message]))
            .toContainEqual(['variants.0.quotas.0.places', 'Ingen plasser er satt.'])
    })
})

function parsedByOperation(values: unknown) {
    const schema = eventOperations.saveSetup.dataSchema
    if (!schema) throw new Error('The save of the setup takes data.')
    return parseData(schema, values)
}
