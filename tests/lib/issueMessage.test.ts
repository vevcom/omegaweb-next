import { errorMessagesOf, issueMessage } from '@/lib/fields/issueMessage'
import { defineSoftCheck, softIssuesOf } from '@/services/softCheck'
import { parseData } from '@/services/parseData'
import { describe, expect, test } from '@jest/globals'
import { z } from 'zod'

const tooShort = { nb: 'For kort', nn: 'For kort', en: 'Too short' }
const required = { nb: 'Må fylles ut', nn: 'Må fyllast ut', en: 'This is required' }

const messagesOf = (schema: z.ZodTypeAny, data: unknown) => {
    const parsed = parseData(schema, data)
    return parsed.success ? [] : errorMessagesOf(parsed.error)
}

describe('the message of an issue', () => {
    test('is the text the schema gave, in every language, wherever zod takes a message', () => {
        const schema = z.object({
            name: z.string().min(2, issueMessage(tooShort)),
            code: z.string().regex(/^x/, { message: issueMessage(tooShort) }),
            age: z.number({ required_error: issueMessage(tooShort) }),
        })

        expect(messagesOf(schema, { name: 'a', code: 'a' })).toEqual([
            { path: ['name'], message: tooShort },
            { path: ['code'], message: tooShort },
            { path: ['age'], message: tooShort },
        ])
    })

    test.each(['For kort', '12', 'null', '{"a":1}', '{"nb":{}}', '{ikke json'])(
        'is as it is when it was given as %j',
        message => {
            expect(messagesOf(z.string().min(2, message), '')).toEqual([{ path: [], message }])
        }
    )

    test('is ours for a required, a too short and a too long field and an invalid email the schema says nothing of', () => {
        const schema = z.object({
            name: z.string().min(1).max(3),
            places: z.number(),
            note: z.string().min(1),
            code: z.string().min(2),
            email: z.string().email(),
        })

        expect(messagesOf(schema, { name: 'Fire', places: null, note: '', code: '', email: '' })).toEqual([
            { path: ['name'], message: expect.objectContaining({ en: 'The maximum length is 3 characters' }) },
            { path: ['places'], message: required },
            { path: ['note'], message: required },
            { path: ['code'], message: required },
            { path: ['email'], message: required },
        ])
        expect(messagesOf(schema, { name: 'Tre', places: 1, note: 'a', code: 'a', email: 'kari' })).toEqual([
            { path: ['code'], message: expect.objectContaining({ en: 'The minimum length is 2 characters' }) },
            { path: ['email'], message: expect.objectContaining({ en: 'Invalid email address' }) },
        ])
        expect(messagesOf(schema, {}).map(({ message }) => message)).toEqual(Array(5).fill(required))
    })

    test('is the schema\'s own there where it has one', () => {
        const schema = z.object({
            name: z.string({ required_error: 'Navn mangler' }),
            places: z.number({ errorMap: () => ({ message: 'Antall mangler' }) }),
            note: z.string().min(1, 'Skriv noe'),
        })

        expect(messagesOf(schema, { note: '' }).map(({ message }) => message))
            .toEqual(['Navn mangler', 'Antall mangler', 'Skriv noe'])
    })

    test('is a text in every language for what a soft check finds too', () => {
        const check = defineSoftCheck<{ name?: string }>({ name: true }, (_, flag) => flag('warning', ['name'], tooShort))

        expect(softIssuesOf(check, {})).toEqual([{ path: ['name'], message: tooShort, level: 'warning' }])
    })
})
