import { oidcDataFieldSchemas } from '@/services/auth/oidc/schemas'
import { eventRegistrationParamsFieldSchemas } from '@/services/events/registration/schemas'
import { eventParamsFieldSchemas } from '@/services/events/schemas'
import { searchParamsFieldSchemas } from '@/services/search/schemas'
import { parseData } from '@/services/parseData'
import { describe, expect, test } from '@jest/globals'
import { z } from 'zod'

describe('an issue the schema gives no text', () => {
    test.each([
        ['left out', z.string(), undefined, 'Må fylles ut'],
        ['emptied', z.number(), null, 'Må fylles ut'],
        ['an empty text', z.string().min(1), '', 'Må fylles ut'],
        ['a text too short', z.string().min(2), 'a', 'Må være minst 2 tegn'],
        ['a text too long', z.string().max(2), 'abc', 'Kan være høyst 2 tegn'],
        ['no number', z.number(), 'a', 'Må være et tall'],
        ['a number that is none', z.number(), Number.NaN, 'Må være et tall'],
        ['no whole number', z.number().int(), 1.5, 'Må være et heltall'],
        ['a negative number', z.number().min(0), -1, 'Kan ikke være negativt'],
        ['a number too small', z.number().min(2), 1, 'Må være minst 2'],
        ['a number too large', z.number().max(2), 3, 'Kan ikke være større enn 2'],
        ['a number at a limit it must be over', z.number().positive(), 0, 'Må være større enn 0'],
        ['a number at a limit it must be under', z.number().lt(2), 2, 'Må være mindre enn 2'],
        ['too few picked', z.array(z.number()).min(1), [], 'Velg minst 1'],
        ['too many picked', z.array(z.number()).max(1), [1, 2], 'Velg maks 1'],
        ['no email', z.string().email(), 'kari', 'Ugyldig e-postadresse'],
        ['no url', z.string().url(), 'omega', 'Må være en full URL'],
        ['a text of another form', z.string().regex(/^a$/), 'b', 'Ugyldig verdi'],
        ['no date', z.date(), 'i dag', 'Ugyldig dato'],
        ['a date that is no instant', z.date(), new Date(Number.NaN), 'Ugyldig dato'],
        ['none of the choices', z.enum(['UP', 'DOWN']), 'LEFT', 'Ugyldig valg'],
        ['another type', z.boolean(), 'ja', 'Ugyldig verdi'],
        ['none of a union', z.union([z.number(), z.literal('ALL')]), 'NONE', 'Ugyldig verdi'],
        ['refused by a refine', z.string().refine(() => false), 'a', 'Ugyldig verdi'],
    ])('is told in Norwegian: %s', (_, schema, value, message) => {
        expect(messagesOf(schema, value)).toEqual([message])
    })
})

test.each([
    ['a check', z.string().min(2, 'Navnet er for kort'), 'a', 'Navnet er for kort'],
    ['a required_error', z.date({ required_error: 'Velg en dag' }), undefined, 'Velg en dag'],
    ['an invalid_type_error', z.number({ invalid_type_error: 'Skriv et tall' }), null, 'Skriv et tall'],
    ['an errorMap', z.number({ errorMap: () => ({ message: 'Velg en bedrift' }) }), null, 'Velg en bedrift'],
])('the text of %s wins', (_, schema, value, message) => {
    expect(messagesOf(schema, value)).toEqual([message])
})

test('a client of the token endpoint is answered in English, as the protocol wants', () => {
    expect(messagesOf(oidcDataFieldSchemas.shape.redirectUri, 'omega')).toEqual(['Invalid url'])
})

test.each([
    ['the site', searchParamsFieldSchemas.shape.query],
    ['the events', eventParamsFieldSchemas.shape.name],
    ['the registrations of an event', eventRegistrationParamsFieldSchemas.shape.search],
])('a search of %s that is too long is told in Norwegian, though params are not parsed with parseData', (_, schema) => {
    const { error } = schema.safeParse('a'.repeat(101))
    expect(error?.issues.map(({ message }) => message)).toEqual(['Kan være høyst 100 tegn'])
})

function messagesOf(schema: z.ZodTypeAny, value: unknown) {
    return parseData(schema, value).error?.issues.map(({ message }) => message)
}
