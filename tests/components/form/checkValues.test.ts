import { checkValues, leftBySave } from '@/components/Form/checkValues'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventSetupChecks } from '@/services/events/setupChecks'
import { texts as eventTexts } from '@/services/events/texts'
import { missingOf } from '@/services/softCheck'
import { describe, expect, test } from '@jest/globals'
import { z } from 'zod'

const schema = z.object({ quote: z.string().min(1, 'Sitatet kan ikke være tomt'), author: z.string().optional() })

describe('checking the values of a declared form', () => {
    test('a field the schema does not know is an issue at that field in development', () => {
        expect(checkValues(schema, { quote: 'Det ordner seg', auhtor: 'Kongen' })).toEqual([
            { path: ['auhtor'], message: expect.stringContaining('auhtor') },
        ])
    })

    test('a field the schema knows and a field with no value are not', () => {
        expect(checkValues(schema, { quote: 'Det ordner seg', author: 'Kongen', auhtor: undefined })).toEqual([])
    })

    test('no field is, when what the schema gives back is not an object with the fields', () => {
        const toText = schema.transform(({ quote }) => quote)

        expect(checkValues(toText, { quote: 'Det ordner seg', author: 'Kongen' })).toEqual([])
    })
})

describe('what a save of the values would leave', () => {
    const accountSchema = z.object({
        account: z.number().nullable().transform(id => id ?? undefined),
        name: z.string(),
    }).partial()

    test('is what the form started from where the schema reads the value as no change', () => {
        expect(leftBySave(accountSchema, { account: null, name: '' }, { account: 5, name: 'Fest' }, ['account', 'name']))
            .toEqual({ account: 5, name: '' })
        expect(leftBySave(accountSchema, { account: 7 }, { account: 5 }, ['account'])).toEqual({ account: 7 })
        expect(leftBySave(accountSchema, { account: null }, { account: null }, ['account'])).toEqual({ account: null })
    })

    test('looks only at the keys it is given', () => {
        expect(leftBySave(accountSchema, { account: null }, { account: 5 }, [])).toEqual({ account: null })
    })

    test('keeps the account of an event whose select is emptied, as the save does, so it is not asked for', () => {
        const startedFrom = {
            location: 'Lophtet',
            eventStart: new Date('2026-12-01T17:00:00Z'),
            eventEnd: new Date('2026-12-01T19:00:00Z'),
            ledgerAccountSelection: 12,
            adminRequirements: [{ conditions: [{ groupId: 1, order: null, onlyActive: true, onlyAdmins: false }] }],
            variants: [{
                name: 'Påmelding',
                registrationStart: new Date('2026-11-20T10:00:00Z'),
                registrationEnd: new Date('2026-11-25T10:00:00Z'),
                takesPayment: true,
                price: 100,
                paymentStart: new Date('2026-11-20T10:00:00Z'),
                paymentEnd: new Date('2026-11-26T10:00:00Z'),
                quotas: [{ name: 'Påmelding', places: 10, visibilityRequirements: [] }],
            }],
        }
        const unpicked = { ...startedFrom, ledgerAccountSelection: null }
        const missing = (from: typeof startedFrom | typeof unpicked) => missingOf(
            eventSetupChecks,
            leftBySave(eventCapabilities.saveSetup.data, unpicked, from, eventSetupChecks.reads),
        )

        expect(missing(startedFrom)).toEqual([])
        expect(missing(unpicked)).toEqual([eventTexts.accountMissing])
    })
})
