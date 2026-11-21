import {
    eventSetupCheckedOf,
    newQuotaSetup,
    newVariantSetup,
    slotsOfSetup,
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
