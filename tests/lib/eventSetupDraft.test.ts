import { eventSetupOf, newQuotaSetup, newVariantSetup, variantSetupsOf } from '@/services/events/setupDraft'
import { eventSetupChecks } from '@/services/events/publishProblems'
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
    registrationStart: opens,
    registrationEnd: closes,
    takesPayment: true,
    price: 15000,
    paymentStart: opens,
    paymentEnd: null,
    requeueUnpaidRegistrations: false,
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

const asSaved = {
    eventStart: new Date(0),
    eventEnd: new Date(0),
    canBeViewedBy: 'ALL' as const,
    ledgerAccount: null,
    adminVisibility: { requirements: [] },
}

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

describe('the setup read from the values of the form', () => {
    test('reads what the checks take', () => {
        const setup = eventSetupOf({
            location: 'Lophtet',
            eventStart: opens,
            eventEnd: closes,
            canBeViewedBy: 'CAN_REGISTER',
            ledgerAccountSelection: 12,
            adminRequirements: [{ conditions: [activeMembersOf(1)] }],
            variants: variantSetupsOf([saved(7, [3])]),
        }, asSaved)

        expect(setup).toMatchObject({
            location: 'Lophtet',
            eventStart: opens,
            canBeViewedBy: 'CAN_REGISTER',
            ledgerAccount: { id: 12 },
            adminVisibility: { requirements: [{ conditions: [activeMembersOf(1)] }] },
        })
        expect(setup.variants).toMatchObject([{ registrationStart: opens, paymentEnd: null, quotas: [{ places: 5 }] }])
    })

    test('falls back on the event as it is saved for what the form has no value for', () => {
        expect(eventSetupOf({}, asSaved)).toEqual({ ...asSaved, location: null, variants: [] })
        expect(eventSetupOf({ canBeViewedBy: 'NOE ANNET', ledgerAccountSelection: null }, asSaved))
            .toMatchObject({ canBeViewedBy: 'ALL', ledgerAccount: null })
        expect(eventSetupOf({ ledgerAccountSelection: 12 }, { ...asSaved, ledgerAccount: { id: 5 } }))
            .toMatchObject({ ledgerAccount: { id: 5 } })
    })

    test('counts emptied places as no places', () => {
        const [variant] = variantSetupsOf([saved(7, [3])])
        const variants = [{ ...variant, quotas: [{ ...variant.quotas[0], places: undefined }] }]

        expect(eventSetupChecks(eventSetupOf({ variants }, asSaved)).map(check => check.message))
            .toContain('Ingen plasser er satt.')
    })
})

function parsedByOperation(values: unknown) {
    const schema = eventOperations.saveSetup.dataSchema
    if (!schema) throw new Error('The save of the setup takes data.')
    return parseData(schema, values)
}
