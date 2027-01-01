import logger from '@/lib/logger'
import { keepErrors } from '@/lib/logger/keepErrors'
import { describeText, withoutSecrets } from '@/lib/logger/withoutSecrets'
import { ParseError, ServiceError, Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { S3ServiceException } from '@aws-sdk/client-s3'
import { describe, expect, jest, test } from '@jest/globals'
import { DriverAdapterError } from '@prisma/driver-adapter-utils'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import Stripe from 'stripe'
import winston from 'winston'
import { z } from 'zod'
import { Writable } from 'stream'
import { readFile } from 'fs/promises'

/** What the log's file holds of a call, as the logger and the format of the file write it. */
function lineOf(write: (log: winston.Logger) => unknown): unknown {
    const lines: unknown[] = []
    const stream = new Writable({
        write(line, _, done) {
            lines.push(JSON.parse(String(line)))
            done()
        },
    })
    const log = keepErrors(winston.createLogger())
    log.add(new winston.transports.Stream({ stream, format: winston.format.json() }))
    write(log)
    expect(lines).toHaveLength(1)
    return lines[0]
}

const stack = expect.stringMatching(/^\s+at /)
const level = 'error'

/** Everything the line of an error holds when it is written with a text, but its level and its stack. */
function heldOf(error: unknown) {
    expect(lineOf(log => log.error('Failed', { error }))).toEqual({
        level, message: 'Failed', error: expect.objectContaining({ stack }),
    })
    const { error: held } = z.object({ error: z.record(z.unknown()) }).parse(lineOf(log => log.error('Failed', { error })))
    return Object.fromEntries(Object.entries(held).filter(([key]) => key !== 'stack'))
}

function thrownBy(act: () => unknown): unknown {
    try {
        act()
    } catch (error) {
        return error
    }
    throw new Error('Nothing was thrown')
}

describe('an error in the log', () => {
    const broken = new Error('It broke')

    test.each<[string, (log: winston.Logger) => unknown, object]>([
        ['alone', log => log.error(broken), { message: 'It broke', name: 'Error', stack }],
        ['behind a text', log => log.error('Failed:', broken), { message: 'Failed: It broke', name: 'Error', stack }],
        ['in the fields', log => log.error('Failed', { error: broken, id: 4 }), {
            message: 'Failed', id: 4, error: { name: 'Error', message: 'It broke', stack },
        }],
        ['in a list, under another key', log => log.error('Failed', { errors: [broken, 'as it is'] }), {
            message: 'Failed', errors: [{ name: 'Error', message: 'It broke', stack }, 'as it is'],
        }],
        ['deep in the fields', log => log.error('Failed', { metadata: { error: broken, provider: 'feide' } }), {
            message: 'Failed', metadata: { error: { name: 'Error', message: 'It broke', stack }, provider: 'feide' },
        }],
        ['behind a text with a % in it', log => log.error('100%sure', { error: broken }), {
            message: '100%sure', error: { name: 'Error', message: 'It broke', stack },
        }],
        ['alone, without a message', log => log.error(new TypeError()), {
            message: 'TypeError', name: 'TypeError', stack,
        }],
    ])('is whole when it is handed over %s', (_, write, held) => {
        expect(lineOf(write)).toEqual({ level, ...held })
    })

    test('is said once when the text says it already', () => {
        const held = { level, name: 'Error', stack }
        expect(lineOf(log => log.error(`Failed: ${broken.message}`, broken)))
            .toEqual({ ...held, message: 'Failed: It broke' })
        expect(lineOf(log => log.error(`Failed: ${broken}`, { error: broken })))
            .toEqual({ level, message: 'Failed: Error: It broke', error: { name: 'Error', stack } })
        expect(lineOf(log => log.error(broken.stack ?? '', { error: broken })))
            .toEqual({ level, message: broken.stack, error: { name: 'Error' } })
    })

    test('has its causes, also when they go in a ring', () => {
        const inner = new Error('No answer')
        inner.cause = new Error('Asked in turn', { cause: inner })
        expect(heldOf(new Error('Fetch failed', { cause: inner }))).toEqual({
            name: 'Error',
            message: 'Fetch failed',
            cause: {
                name: 'Error',
                message: 'No answer',
                stack,
                cause: { name: 'Error', message: 'Asked in turn', stack, cause: '[Circular]' },
            },
        })
    })

    test('has its code when Node throws it, and the errors it gathers', async () => {
        const missing: unknown = await readFile('no-such-file').catch((error: unknown) => error)
        const told = { name: 'Error', code: 'ENOENT', message: expect.stringContaining('no such file') }
        expect(lineOf(log => log.error('Failed', { error: missing }))).toMatchObject({ error: told })
        expect(heldOf(new AggregateError([missing, 'no reason']))).toEqual({
            name: 'AggregateError', errors: [expect.objectContaining(told), 'no reason'],
        })
    })

    test('has the code and the sentences of a service error, and which field was wrong but not its value', () => {
        expect(heldOf(new ServiceError('BAD DATA', 'Navnet er for langt.'))).toEqual({
            name: 'ServiceError', message: 'BAD DATA', errorCode: 'BAD DATA', errors: [{ message: 'Navnet er for langt.' }],
        })
        expect(heldOf(new Smorekopp('NOT FOUND'))).toEqual({
            name: 'ServiceError', message: 'NOT FOUND', errorCode: 'NOT FOUND', errors: [],
        })

        const parsed = z.object({ kind: z.enum(['a', 'b']) }).safeParse({ kind: 'hemmelig' })
        if (parsed.success) throw new Error('The kind is none of the two.')
        const wrong = { name: 'ZodError', message: 'invalid_enum_value at "kind"' }
        expect(heldOf(parsed.error)).toEqual(wrong)
        expect(heldOf(new ParseError(parsed, 'data'))).toEqual({
            name: 'ServiceError',
            message: 'BAD DATA',
            errorCode: 'BAD DATA',
            errors: [{ message: 'Feil i dataene' }],
            cause: { ...wrong, stack },
        })
    })
})

describe('what is no error in the log', () => {
    test.each<[string, (log: winston.Logger) => unknown, object]>([
        ['a text that is thrown', log => log.error('Failed:', 'no reason'), { message: 'Failed: no reason' }],
        ['a text alone', log => log.error('Failed'), { message: 'Failed' }],
        ['an empty text', log => log.error(''), { message: '' }],
        ['nothing behind the text', log => log.error('Failed', undefined), { message: 'Failed' }],
        ['fields with a message', log => log.error('Prisma', { message: 'It said so', id: 1 }), {
            message: 'Prisma It said so', id: 1,
        }],
        ['a bigint and a symbol in the fields', log => log.error('Failed', { of: { a: BigInt(4), b: Symbol('b') } }), {
            message: 'Failed', of: { a: '4', b: 'Symbol(b)' },
        }],
        ['a date', log => log.error('Failed', { at: new Date(0) }), { message: 'Failed', at: '1970-01-01T00:00:00.000Z' }],
    ])('is as it was given: %s', (_, write, held) => {
        expect(lineOf(write)).toEqual({ level, ...held })
    })
})

describe('what the log holds of an error that carries something secret', () => {
    test('a Prisma error has its model and not the row', () => {
        const meta = {
            modelName: 'User',
            driverAdapterError: new DriverAdapterError({
                kind: 'postgres', code: '23502', severity: 'ERROR', message: 'null value in column "email"',
                detail: 'Failing row contains (1, hemmelig).', column: undefined, hint: undefined,
            }),
        }
        const error = new PrismaClientKnownRequestError('Null constraint violation', {
            code: 'P2011', clientVersion: '7', meta,
        })

        expect(heldOf(error)).toEqual({
            name: 'PrismaClientKnownRequestError',
            message: 'Null constraint violation',
            code: 'P2011',
            meta: { modelName: 'User' },
        })
        expect(JSON.stringify(lineOf(log => log.error('Failed:', error)))).not.toContain('hemmelig')
        const { driverAdapterError } = meta
        expect(JSON.stringify(heldOf(new Error('Wrapped', { cause: driverAdapterError })))).not.toContain('hemmelig')
        expect(heldOf(driverAdapterError)).toMatchObject({ cause: { kind: 'postgres', code: '23502' } })
    })

    test('a query that Prisma refuses is told of without the values it was given', async () => {
        const query = { where: { username: 'hemmelig', noSuchField: 'skjult' } }
        const error: unknown = await prisma.user.findFirst(query).catch((refused: unknown) => refused)

        const { message } = z.object({ message: z.string() }).parse(heldOf(error))
        expect(message).toContain('prisma.user.findFirst()')
        expect(message).toContain('Unknown argument `noSuchField`')
        expect(message).not.toMatch(/hemmelig|skjult/)
    })

    test('nor does the line Prisma\'s own event is written on have them', async () => {
        const logged = jest.spyOn(logger, 'error').mockImplementation(() => logger)
        const query = { where: { username: 'hemmelig', noSuchField: 'skjult' } }
        await expect(prisma.user.findFirst(query)).rejects.toThrow()
        const lines = JSON.stringify(logged.mock.calls)
        logged.mockRestore()

        expect(lines).toContain('prisma.user.findFirst()` invocation: Unknown argument `noSuchField`')
        expect(lines).not.toMatch(/hemmelig|skjult/)
    })

    test('a payment error has its code and request, and not the payment', () => {
        const error = Object.assign(Stripe.errors.StripeError.generate({
            type: 'card_error',
            code: 'card_declined',
            message: 'Your card was declined.',
            decline_code: 'expired_card',
            param: 'card',
            requestId: 'req_1',
            statusCode: 402,
            headers: { 'x-hemmelig': '1' },
        }), {
            payment_intent: { client_secret: 'hemmelig' },
            payment_method: { card: { last4: '4242' }, billing_details: { email: 'hemmelig@example.com' } },
        })
        expect(heldOf(error)).toEqual({
            name: 'Error',
            message: 'Your card was declined.',
            code: 'card_declined',
            type: 'StripeCardError',
            decline_code: 'expired_card',
            param: 'card',
            statusCode: 402,
            requestId: 'req_1',
        })
    })

    test('an event that is not from the payment service has neither its signature nor its content', () => {
        const { webhooks } = new Stripe('sk_test_1')
        const read = () => webhooks.constructEvent('{"email":"hemmelig"}', 't=1,v1=hemmelig', 'whsec_1')
        const held = heldOf(thrownBy(read))
        expect(held).toEqual({
            name: 'Error',
            message: expect.stringContaining('No signatures found matching the expected signature for payload.'),
            type: 'StripeSignatureVerificationError',
        })
        expect(JSON.stringify(held)).not.toContain('hemmelig')
    })

    test('an error of the object store has its name and not the request', () => {
        const error = Object.assign(new S3ServiceException({
            name: 'SignatureDoesNotMatch',
            $fault: 'client',
            message: 'The signature does not match.',
            $metadata: { httpStatusCode: 403, requestId: 'hemmelig' },
        }), {
            AWSAccessKeyId: 'hemmelig',
            StringToSign: 'hemmelig',
            $response: { headers: { authorization: 'hemmelig' } },
        })
        const held = { name: 'SignatureDoesNotMatch', message: 'The signature does not match.' }
        expect(heldOf(error)).toEqual(held)
        expect(heldOf(new Error('The store failed', { cause: error }))).toEqual({
            name: 'Error', message: 'The store failed', cause: { ...held, stack },
        })
    })

    test('a cause is without its secret, as the error itself', () => {
        const cause = new Error('Refused kari.nordmann@example.com at https://example.com/a?token=hemmelig')
        expect(heldOf(new Error('Failed', { cause }))).toMatchObject({
            cause: { message: 'Refused ***@example.com at https://example.com/a?***' },
        })
    })

    test.each<[string, unknown, unknown]>([
        ['an object', { message: 'No for ola@example.com', code: 'NO', password: 'hemmelig' }, {
            message: 'No for ***@example.com', code: 'NO',
        }],
        ['an object of a class', new (class {
            token = 'hemmelig'
        })(), {}],
        ['a text', 'No for ola@example.com, token=hemmelig', 'No for ***@example.com, token=***'],
    ])('%s that is thrown has only what is known to be no secret', (_, error, held) => {
        expect(lineOf(log => log.error('Failed', { error }))).toEqual({ level, message: 'Failed', error: held })
    })

    test('a mail error has the answer of the server and not whom it was for', () => {
        const error = Object.assign(new Error('550 <kari.nordmann@example.com> is unknown'), {
            code: 'EENVELOPE',
            responseCode: 550,
            response: '550 <kari.nordmann@example.com> is unknown',
            recipient: 'kari.nordmann@example.com',
            rejected: ['kari.nordmann@example.com'],
            rejectedErrors: [new Error('550 <kari.nordmann@example.com> is unknown')],
        })
        expect(heldOf(error)).toEqual({
            name: 'Error', message: '550 <***@example.com> is unknown', code: 'EENVELOPE', responseCode: 550,
        })
    })

    test.each([
        ['No answer from https://example.com/a?token=hemmelig&b=1', 'No answer from https://example.com/a?***'],
        ['No route to postgres://user:hemm@elig@db:5432/x', 'No route to postgres://***@db:5432/x'],
        ['Refused {"password":"hemmelig, skjult\\"; a","id":1}', 'Refused {"password":"***","id":1}'],
        [
            'Failed: \nInvalid `prisma.a.b()` invocation:\n\n{ a: "hemmelig" }\n\nNo `a`',
            'Failed: \nInvalid `prisma.a.b()` invocation: No `a`',
        ],
        ['No route to redis://user:hemmelig@redis:6379', 'No route to redis://***@redis:6379'],
        [
            'ERR unknown command \'HELLO\', with args beginning with: \'3\' \'AUTH\' \'default\' \'hemmelig\' ',
            'ERR unknown command \'HELLO\', with args beginning with: ***',
        ],
        [
            'ERR unknown command `HELLO`, with args beginning with: `3`, `AUTH`, `hemmelig`, ',
            'ERR unknown command `HELLO`, with args beginning with: ***',
        ],
        ['Refused Authorization: Bearer hemmelig.abc1', 'Refused Authorization: Bearer ***'],
        ['Bad token eyJhbGciOi.eyJzdWIi.c2ln here', 'Bad token *** here'],
        ['No such intent: pi_1_secret_hemmelig', 'No such intent: pi_1_secret_***'],
        ['No key sk_test_hemmelig or whsec_hemmelig', 'No key sk_*** or whsec_***'],
        ['Refused password=hemmelig, {"token":"hemmelig"}', 'Refused password=***, {"token":"***"}'],
        ['Unknown: kåre.øberg@example.com', 'Unknown: ***@example.com'],
        ['Basic setup failed, the bearer token is missing', 'Basic setup failed, the bearer token is missing'],
        ['Failing row contains (1, a\nhemmelig).', 'Failing row contains (***).'],
        ['Failing row contains (1, hemmelig).', 'Failing row contains (***).'],
        ['Key (username)=(hemmelig) already exists.', 'Key (username)=(***) already exists.'],
    ])('a message is without its secret: %s', (message, held) => {
        expect(heldOf(new Error(message))).toMatchObject({ message: held })
    })

    test('a very long message is cut and says so, with no half of a secret at its end', () => {
        const start = 'word '.repeat(999)
        const long = `${start}kari.nordmann@example.com`
        expect(heldOf(new Error(long))).toMatchObject({ message: `${start}***@e… (cut, it was 5020 characters)` })
        expect(heldOf(new Error('a'.repeat(200_000)))).toMatchObject({
            message: `${'a'.repeat(5000)}… (cut, it was 200000 characters)`,
        })
    })

    test('a list of very many errors is cut and says so', () => {
        const errors = Array.from({ length: 100_000 }, () => new Error('It broke'))
        const described = [...Array.from({ length: 10 }, () => ({
            name: 'Error', message: 'It broke', stack,
        })), '… (cut, 99990 more)']

        const before = process.cpuUsage()
        const held = lineOf(log => log.error('Failed', { errors }))
        const heldOfAll = heldOf(new AggregateError(errors))
        const { user, system } = process.cpuUsage(before)

        expect(held).toEqual({ level, message: 'Failed', errors: described })
        expect(heldOfAll).toEqual({ name: 'AggregateError', errors: described })
        expect((user + system) / 1000).toBeLessThan(2000)
    })

    test.each([
        'a', 'a.', 'a-', ' with args beginning with', 'eyJa-', 'eyJa', 'a://', 'a@', 'Bearer ', ')=(', 'token=', '"token":"',
        '\\', 'Invalid `', '\n', 'å',
    ])(
        'the patterns take time by the length of the text alone: %j over and over', part => {
            // The time of the processor, which a busy machine does not add to. By the square of the length it is 20 s.
            const before = process.cpuUsage()
            withoutSecrets(part.repeat(200_000 / part.length))
            describeText(part.repeat(200_000 / part.length))
            const { user, system } = process.cpuUsage(before)
            expect((user + system) / 1000).toBeLessThan(2000)
        },
    )
})

describe('the logger never throws', () => {
    /** The holder, with a field that throws when it is read. */
    function throwing<Holder extends object>(key: string, holder: Holder) {
        Reflect.defineProperty(holder, key, {
            enumerable: true,
            get() {
                throw new Error('No reading')
            },
        })
        return holder
    }
    const withField = (key: string, value: unknown) => Object.assign(new Error('It broke'), { [key]: value })
    const revoked = Proxy.revocable(new Error('It broke'), {})
    revoked.revoke()
    let deep = new Error('The first')
    for (let causes = 0; causes < 20_000; causes++) deep = new Error('It broke', { cause: deep })
    const loop = new Error('It broke')
    loop.cause = { error: loop }
    const unwritable = { a: new (class {
        toJSON() {
            throw new Error('No writing')
        }
    })() }

    const broke = { name: 'Error', message: 'It broke' }
    const nameless = { message: 'Failed (something that could not be described)' }
    // With what is held of each when it is the `error` in the fields.
    test.each<[string, unknown, object]>([
        ['no message', withField('message', undefined), { error: { name: 'Error' } }],
        ['a number as its message', withField('message', 4), { error: { name: 'Error' } }],
        ['an object as its message', withField('message', { a: 1 }), { error: { name: 'Error' } }],
        ['a number as its stack', withField('stack', 4), { error: broke }],
        ['a message that throws', throwing('message', new Error('It broke')), { error: { name: 'Error' } }],
        ['a stack that throws', throwing('stack', new Error('It broke')), { error: broke }],
        ['a code that throws', throwing('code', new Error('It broke')), { error: broke }],
        ['a name that throws', throwing('name', new Error('It broke')), { error: broke }],
        ['a cause that throws', throwing('cause', new Error('It broke')), { error: broke }],
        ['a proxy of an error', new Proxy(new Error('It broke'), {}), { error: broke }],
        ['a revoked proxy', revoked.proxy, nameless],
        ['a frozen error', Object.freeze(new Error('It broke')), { error: broke }],
        ['20 000 causes', deep, { error: { ...broke, cause: { ...broke, cause: broke } } }],
        ['causes that loop', loop, { error: { ...broke, cause: {} } }],
        ['a service error without its sentences', Object.assign(new Smorekopp('NOT FOUND'), { errors: undefined }), {
            message: 'Failed (ServiceError that could not be described)',
        }],
        ['null', null, { error: null }],
        ['undefined', undefined, {}],
        ['a symbol', Symbol('thrown'), { error: 'Symbol(thrown)' }],
        ['a bigint', BigInt(4), { error: '4' }],
        ['a function', () => 'thrown', {}],
        ['an object with a bigint and a symbol', { a: BigInt(4), b: Symbol('b') }, { error: {} }],
        ['an object that throws when it is read', throwing('a', {}), { error: {} }],
        ['an object that throws when it is written', unwritable, { error: {} }],
        ['an object without a prototype', Object.create(null), { error: {} }],
    ])('%s', (_, thrown, held) => {
        expect(lineOf(log => log.error(thrown))).toMatchObject({ level })
        expect(lineOf(log => log.error('Failed:', thrown))).toMatchObject({
            level, message: expect.stringMatching(/^Failed:/),
        })
        expect(lineOf(log => log.error('Failed', { error: thrown }))).toMatchObject({ level, message: 'Failed', ...held })
    })

    test('and keeps the error when it is what stands beside it that cannot be written', () => {
        expect(lineOf(log => log.error('Failed', { error: new Error('It broke'), unwritable }))).toEqual({
            level,
            message: 'Failed (what stood beside its error could not be written)',
            error: { ...broke, stack },
        })
    })

    test('and says what it can of an error it cannot describe', () => {
        expect(lineOf(log => log.error('Failed', { error: throwing('code', new Error('It broke')) }))).toEqual({
            level, message: 'Failed', error: { name: 'Error', message: 'It broke', stack },
        })
        const broken = Object.assign(new Smorekopp('NOT FOUND'), { errors: undefined })
        expect(lineOf(log => log.error('Failed', { error: broken }))).toEqual({
            level, message: 'Failed (ServiceError that could not be described)',
        })
    })
})
