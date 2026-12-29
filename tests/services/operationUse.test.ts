import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { ServiceError } from '@/services/error'
import { LOAD_MINUTES, readLastErrors, readLoad, recordUse } from '@/services/operationUse'
import { defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import { z } from 'zod'

const failing = {
    params: z.object({ how: z.enum(['not', 'refused', 'broken', 'P2034', 'P1001']) }),
    authorizer: Require.nothing(),
}
const unreadable = z.object({ text: z.string().refine((): boolean => {
    throw new TypeError('Thrown outside the operation')
}) })
const innerContract = defineContract('operationUseInner', {
    read: failing,
    parse: { params: unreadable, authorizer: Require.nothing() },
})
const outerContract = defineContract('operationUseOuter', { read: failing, parse: { authorizer: Require.nothing() } })

const readInner = defineOperation(innerContract.read, {
    read: true,
    operation: ({ params: { how } }) => {
        if (how === 'refused') throw new ServiceError('NOT FOUND', 'Not there')
        if (how === 'broken') throw new TypeError('Holds what ola@example.org wrote')
        if (how !== 'not') throw new PrismaClientKnownRequestError('Of the database', { code: how, clientVersion: 'x' })
        return how
    },
})
const readOuter = defineOperation(outerContract.read, {
    read: true,
    operation: ({ params }) => readInner.internalCall({ params }),
})
const parseInner = defineOperation(innerContract.parse, { read: true, operation: () => 'parsed' })
const parseOuter = defineOperation(outerContract.parse, {
    read: true,
    operation: () => parseInner.internalCall({ params: { text: 'any' } }),
})

const loadOf = (name: string, now?: number) => readLoad(now).rows.find(row => row.name === name)?.numbers
const errorsOf = (source: string) => readLastErrors().lines.filter(line => line.source === source)

afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
})

describe('the use of the operations', () => {
    test('leaves what an operation gives and throws as it is', async () => {
        const [result, error] = [{ is: 'the result' }, new TypeError('The error')]

        expect(await recordUse('operationUsePassed.read', () => Promise.resolve(result))).toBe(result)
        await expect(recordUse('operationUsePassed.read', () => Promise.reject(error))).rejects.toBe(error)
    })

    test('is counted on the service of each, with a fault as failed and a refusal not', async () => {
        await readOuter.internalCall({ params: { how: 'not' } })
        await expect(readOuter.internalCall({ params: { how: 'refused' } })).rejects.toThrow()
        await expect(readOuter.internalCall({ params: { how: 'broken' } })).rejects.toThrow()

        for (const name of ['operationUseInner', 'operationUseOuter']) {
            expect(loadOf(name)).toEqual([3, 1, expect.any(Number)])
            expect(loadOf(name, Date.now() + LOAD_MINUTES * 60 * 1000)).toBeUndefined()
        }
    })

    test('is counted for a call with a session, as from a page or a route', async () => {
        const callsOf = (name: string) => loadOf(name)?.[0] ?? 0
        const [outer, inner] = [callsOf('operationUseOuter'), callsOf('operationUseInner')]
        await readOuter({ params: { how: 'not' }, session: Session.empty() })

        expect(callsOf('operationUseOuter')).toBe(outer + 1)
        expect(callsOf('operationUseInner')).toBe(inner + 1)
    })

    test('is told with the most used service first, and the time of each call', async () => {
        // Moved by the calls alone, since jest shares `performance` with all else in the process, which may read it too.
        const clock = { now: 0 }
        jest.spyOn(performance, 'now').mockImplementation(() => clock.now)
        for (const [service, tookMs] of [['Seldom', 5], ['Often', 30], ['Often', 10]] as const) {
            await recordUse(`operationUse${service}.read`, () => {
                clock.now += tookMs
                return Promise.resolve()
            })
        }

        expect(readLoad().rows.filter(({ name }) => /Seldom|Often/.test(name))).toEqual([
            { name: 'operationUseOften', numbers: [2, 0, 20] },
            { name: 'operationUseSeldom', numbers: [1, 0, 5] },
        ])
    })

    test('is let go of once it is old, so that it does not grow', async () => {
        const start = Date.now()
        const clock = jest.spyOn(Date, 'now').mockReturnValue(start)
        await recordUse('operationUseOld.read', () => Promise.resolve())
        clock.mockReturnValue(start + LOAD_MINUTES * 60 * 1000)
        // Read as at the start, when what was counted then is not old.
        expect(loadOf('operationUseOld', start)).toBeDefined()

        await recordUse('operationUseNew.read', () => Promise.resolve())
        expect(loadOf('operationUseOld', start)).toBeUndefined()
    })

    test('has the errors of every service, the newest first', async () => {
        let now = Date.now()
        jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'performance'] })
        for (const service of ['operationUseA', 'operationUseB', 'operationUseA']) {
            jest.setSystemTime(now++)
            await expect(recordUse(`${service}.read`, () => Promise.reject(new TypeError('Any')))).rejects.toThrow()
        }

        expect(readLastErrors().lines.map(({ source }) => source).filter((source = '') => /Use[AB]$/.test(source)))
            .toEqual(['operationUseA', 'operationUseB', 'operationUseA'])
    })

    test.each([
        ['P2034', 'SERVER ERROR'],
        ['P1001', 'UNKNOWN ERROR'],
    ] as const)('has the code of a Prisma error, %s, and not the %s it is answered as', async (how, errorCode) => {
        await expect(readInner.internalCall({ params: { how } })).rejects.toMatchObject({ errorCode })

        expect(errorsOf('operationUseInner')[0].text).toBe(`read: PrismaClientKnownRequestError ${how}`)
    })

    test('has an error once, where it happened, with its kind and not what it says', async () => {
        const before = errorsOf('operationUseInner').length
        await expect(readOuter.internalCall({ params: { how: 'broken' } }))
            .rejects.toThrow(new ServiceError('UNKNOWN ERROR', 'En ukjent feil oppstod.'))

        expect(errorsOf('operationUseOuter')).toEqual([])
        expect(errorsOf('operationUseInner')).toHaveLength(before + 1)
        expect(errorsOf('operationUseInner')[0].text).toBe('read: TypeError')
        expect(JSON.stringify(readLastErrors())).not.toContain('ola@example.org')
    })

    test('has an error once also where the operation it happened in did not turn it into another', async () => {
        const before = errorsOf('operationUseInner').length
        await expect(parseOuter.internalCall({})).rejects.toThrow()

        expect(errorsOf('operationUseOuter')).toEqual([])
        expect(errorsOf('operationUseInner')).toHaveLength(before + 1)
        expect(errorsOf('operationUseInner')[0].text).toBe('parse: TypeError')
    })

    test('has the last few errors of a service, however many there are', async () => {
        for (let count = 0; count < 10; count++) {
            await expect(readInner.internalCall({ params: { how: 'broken' } })).rejects.toThrow()
        }

        expect(errorsOf('operationUseInner')).toHaveLength(5)
    })
})
