import { defineErrors } from '@/lib/errors/defineErrors'
import { faultsOf, isSmorekoppType, Smorekopp } from '@/lib/errors/error'
import { commonErrorSaying } from '@/lib/errors/oldForm'
import { describe, expect, test } from '@jest/globals'
import type { Fault } from '@/lib/errors/error'

const locationErrors = defineErrors('lockers.locations', {
    hasLockers: {
        kind: 'UNPERMITTED CASCADE',
        text: ({ building, lockers }: { building: string, lockers: number }) => ({
            nb: `${building} har ${lockers} skap.`,
            en: `${building} has ${lockers} lockers.`,
        }),
    },
    isTaken: { kind: 'DUPLICATE', text: { nb: 'Lokasjonen finnes allerede.' } },
    refused: { kind: 'BAD DATA', text: ({ faults }: { faults: readonly Fault[] }) => ({ nb: `${faults.length} feil` }) },
})
const hasLockers = locationErrors.hasLockers({ building: 'A', lockers: 14 })
const takenName = { ...locationErrors.isTaken(), path: ['name'] }

describe('a declared error', () => {
    test('is plain data: its code, its kind, what it was given and the text made from that', () => {
        expect(hasLockers).toEqual({
            code: 'lockers.locations.hasLockers',
            kind: 'UNPERMITTED CASCADE',
            data: { building: 'A', lockers: 14 },
            text: { nb: 'A har 14 skap.', en: 'A has 14 lockers.' },
        })
        expect(locationErrors.isTaken()).toEqual({
            code: 'lockers.locations.isTaken',
            kind: 'DUPLICATE',
            data: {},
            text: { nb: 'Lokasjonen finnes allerede.' },
        })
    })

    test('is recognised after it has crossed as JSON, and what lacks a part of one is not', () => {
        const broken = [
            { text: undefined }, { text: { nb: 5 } }, { text: { nb: 'a', en: 5 } }, { data: [] }, { kind: 'toString' },
        ].map(part => ({ ...hasLockers, ...part }))

        expect(isSmorekoppType(JSON.parse(JSON.stringify(hasLockers)))).toBe(true)
        for (const other of [undefined, 'DUPLICATE', new Error('a'), ...broken]) {
            expect(isSmorekoppType(other)).toBe(false)
        }
    })

    test('gives the faults it holds, and itself, at no value, when it holds none', () => {
        expect(faultsOf(locationErrors.refused({ faults: [takenName] }))).toEqual([takenName])
        expect(faultsOf(hasLockers)).toEqual([{ ...hasLockers, path: [] }])

        const refusedForNothing = locationErrors.refused({ faults: [] })
        expect(faultsOf(refusedForNothing)).toEqual([{ ...refusedForNothing, path: [] }])
    })
})

describe('what is thrown', () => {
    test('holds the error, and says its kind and code to a log, and not the data, which may name a person', () => {
        const cause = new Error('a detail for the log')
        const thrown = new Smorekopp(hasLockers, { cause })

        expect(thrown.error).toBe(hasLockers)
        expect(thrown.cause).toBe(cause)
        expect(thrown.message).toBe('UNPERMITTED CASCADE lockers.locations.hasLockers')
    })

    test('answers by the names of the old form too, each fault with its path', () => {
        expect(new Smorekopp(hasLockers)).toMatchObject({
            errorCode: 'UNPERMITTED CASCADE',
            errors: [{ message: hasLockers.text }],
        })
        expect(new Smorekopp(locationErrors.refused({ faults: [takenName] })).errors)
            .toEqual([{ path: ['name'], message: takenName.text }])
    })
})

describe('an error of the old form', () => {
    test('is the common error of its kind with the text given, and its message is the kind', () => {
        const thrown = new Smorekopp('NOT FOUND', 'Fant ikke hytta')

        expect(thrown).toMatchObject({
            message: 'NOT FOUND',
            errorCode: 'NOT FOUND',
            errors: [{ message: 'Fant ikke hytta' }],
            error: { code: 'common.NOT FOUND', kind: 'NOT FOUND', data: {}, text: { nb: 'Fant ikke hytta' } },
        })
    })

    test('has its kind and its text once in a log of the whole error', () => {
        const thrown = new Smorekopp('NOT FOUND', 'Fant ikke hytta')

        expect(JSON.parse(JSON.stringify(thrown))).toEqual({
            name: 'Smorekopp',
            errorCode: 'NOT FOUND',
            error: { code: 'common.NOT FOUND', kind: 'NOT FOUND', data: {}, text: { nb: 'Fant ikke hytta' } },
        })
    })

    test('without a text says nothing in the old shape, and what its kind says in the new', () => {
        const thrown = new Smorekopp('NOT FOUND')

        expect(thrown.errors).toEqual([])
        expect(thrown.error.text.nb).toBe('Fant ikke ressursen')
    })

    test('with a list has a fault for each, at its path', () => {
        const error = commonErrorSaying('BAD DATA', [{ path: ['name'], message: 'For kort' }, { message: 'Fullt' }])

        expect(faultsOf(error)).toMatchObject([
            { kind: 'BAD DATA', path: ['name'], text: { nb: 'For kort' } },
            { kind: 'BAD DATA', path: [], text: { nb: 'Fullt' } },
        ])
    })
})
