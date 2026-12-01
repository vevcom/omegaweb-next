import { createFormStore } from '@/components/Form/Declared/formStore'
import { describe, expect, test } from '@jest/globals'
import type { FormValues } from '@/components/Form/Declared/formStore'

const nothingRefused = () => []

const defaults = () => ({
    variants: [
        { id: 1, name: 'Vanlig', quotas: [{ name: 'Alle', places: 5 }] },
        { id: 2, name: 'VIP', quotas: [{ name: 'Styret', places: 1 }, { name: 'Andre', places: 2 }] },
    ],
})

describe('a list in the store of a declared form', () => {
    test('adds, removes and moves rows, each keeping its key', () => {
        const store = createFormStore(nothingRefused, defaults())
        const [vanlig, vip] = store.keys('variants')

        store.addRow('variants', { name: 'Tredje', quotas: [] })
        const [, , tredje] = store.keys('variants')
        expect(new Set([vanlig, vip, tredje]).size).toBe(3)

        store.removeRow('variants', 0)
        expect(store.keys('variants')).toEqual([vip, tredje])
        expect(store.value('variants.0.name')).toBe('VIP')

        store.moveRows('variants', [tredje, vip])
        expect(store.keys('variants')).toEqual([tredje, vip])
        expect(store.value('variants.1.quotas.1.name')).toBe('Andre')
    })

    test('keeps the keys of a list until its rows are added, taken out or moved, and renews them when it is written', () => {
        const store = createFormStore(nothingRefused, defaults())
        const keys = store.keys('variants')
        const quotaKeys = store.keys('variants.1.quotas')

        store.setValue('variants.1.name', 'Gull')
        expect(store.keys('variants')).toBe(keys)

        store.removeRow('variants', 0)
        expect(store.keys('variants.0.quotas')).toEqual(quotaKeys)

        store.setValue('variants', [{ name: 'Ny', quotas: [] }])
        expect(store.keys('variants')).toHaveLength(1)
        expect(store.keys('variants')).not.toContain(keys[1])
    })

    test('shows an issue at the field of its row, by the whole path, and the rest with the general ones', () => {
        const store = createFormStore(() => [
            { path: ['variants', 1, 'quotas', 0, 'places'], message: 'Antall plasser må fylles ut' },
            { path: ['variants', 0, 'name'], message: 'Varianten må ha et navn' },
            { path: ['variants'], message: 'For mange varianter' },
        ], defaults())
        store.mount('variants', [], 'own')
        store.mount('variants.1.quotas.0.places', undefined)
        store.mount('variants.1.quotas.1.places', undefined)

        expect(store.startSubmit()).toBeUndefined()
        expect(store.errors('variants.1.quotas.0.places').map(issue => issue.message))
            .toEqual(['Antall plasser må fylles ut'])
        expect(store.errors('variants.1.quotas.1.places')).toEqual([])
        expect(store.errors('variants').map(issue => issue.message)).toEqual(['For mange varianter'])
        expect(store.generalErrors().map(issue => issue.message)).toEqual(['Varianten må ha et navn'])
    })

    test('names the row of an issue shown above a list that names its rows, where there are several', () => {
        const unnamedQuota = { path: ['variants', 1, 'quotas', 0, 'name'], message: 'Kvoten må ha et navn' }
        const store = createFormStore(() => [unnamedQuota], defaults())
        store.mount('variants', undefined)
        store.mount('variants', [], 'own')
        store.nameRows('variants', 'name')

        expect(store.startSubmit()).toBeUndefined()
        expect(store.errors('variants').map(issue => issue.message)).toEqual(['VIP: Kvoten må ha et navn'])

        store.removeRow('variants', 0)
        expect(store.errors('variants').map(issue => issue.message)).toEqual(['Kvoten må ha et navn'])
    })

    test('moves an error with its row when a row above it is taken out', () => {
        let refuses = true
        const taken = [{ path: ['variants', 1, 'name'], message: 'Navnet er tatt' }]
        const store = createFormStore(() => (refuses ? taken : []), defaults())
        store.mount('variants', [], 'own')
        store.mount('variants.0.name', '')
        store.mount('variants.1.name', '')
        store.startSubmit()
        expect(store.errors('variants.1.name')).toHaveLength(1)

        refuses = false
        store.removeRow('variants', 0)
        expect(store.errors('variants.1.name')).toEqual([])
    })

    test('drops the errors of the rows of a list written whole', () => {
        const store = createFormStore(emptyNameRefused, defaults())
        store.mount('variants', [], 'own')
        store.mount('variants.1.name', '')
        store.setValue('variants.1.name', '')
        store.leave('variants.1.name')
        expect(store.errors('variants.1.name')).toHaveLength(1)

        store.setValue('variants', [{ name: 'Ny', quotas: [] }, { name: 'Også ny', quotas: [] }])
        expect(store.errors('variants.1.name')).toEqual([])
    })

    test('checks a changed field that is left after a row above it is taken out, and not one moved onto its place', () => {
        const store = createFormStore(emptyNameRefused, defaults())
        store.mount('variants', [], 'own')
        store.mount('variants.0.name', '')
        store.mount('variants.1.name', '')
        store.setValue('variants.1.name', '')
        store.removeRow('variants', 0)
        store.leave('variants.0.name')
        expect(store.errors('variants.0.name').map(issue => issue.message)).toEqual(['Varianten må ha et navn'])

        store.setValue('variants.0.name', 'VIP')
        store.leave('variants.0.name')
        store.addRow('variants', { name: '', quotas: [] })
        store.moveRows('variants', [...store.keys('variants')].reverse())
        store.leave('variants.0.name')
        expect(store.errors('variants.0.name')).toEqual([])
    })

    test('moves a reader with its row, and drops it with a row taken out', () => {
        const store = createFormStore(nothingRefused, defaults())
        store.mount('variants', [], 'own')
        store.setReader('variants.1.name', () => 'Gull')

        store.moveRows('variants', [...store.keys('variants')].reverse())
        expect([store.value('variants.0.name'), store.value('variants.1.name')]).toEqual(['Gull', 'Vanlig'])
        store.startSubmit()
        store.succeed()
        store.clearSuccess()
        expect(store.savedValue('variants.0.name')).toBe('Gull')

        store.setReader('variants.1.name', () => 'Sølv')
        store.removeRow('variants', 1)
        expect(store.startSubmit()).toEqual({ variants: [{ ...defaults().variants[1], name: 'Gull' }] })
        store.succeed()
        expect(store.unsaved()).toBe(false)
    })

    test('sends a list whole, with what no field shows', () => {
        const store = createFormStore(nothingRefused, defaults())
        store.mount('variants', [], 'own')
        store.mount('variants.0.name', '')
        store.setValue('variants.0.name', 'Ordinær')

        expect(store.startSubmit()).toEqual({
            variants: [{ ...defaults().variants[0], name: 'Ordinær' }, defaults().variants[1]],
        })
    })

    test('puts back what it started from on discard, and renders its fields anew', () => {
        const store = createFormStore(nothingRefused, defaults())
        const keys = store.keys('variants')
        store.removeRow('variants', 0)
        store.setValue('variants.0.name', 'Gull')
        expect(store.unsaved()).toBe(true)

        store.discard()
        expect(store.unsaved()).toBe(false)
        expect(store.value('variants')).toEqual(defaults().variants)
        expect(store.keys('variants')).not.toEqual(keys)
        expect(store.generation()).toBe(1)
    })

    test('starts from what it saved, takes new defaults when nothing is unsaved, and discards to them', () => {
        const store = createFormStore(nothingRefused, defaults())
        store.mount('variants', [], 'own')
        store.addRow('variants', { name: 'Tredje', quotas: [] })
        store.startSubmit()
        store.succeed()
        expect(store.unsaved()).toBe(false)

        const saved = { variants: [...defaults().variants, { id: 3, name: 'Tredje', quotas: [] }] }
        store.takeDefaults(saved)
        expect(store.value('variants.2.id')).toBe(3)

        store.setValue('variants.0.name', 'Ulagret')
        store.takeDefaults(defaults())
        expect(store.value('variants.0.name')).toBe('Ulagret')
        expect(store.value('variants')).toHaveLength(3)

        store.discard()
        expect(store.value('variants')).toEqual(defaults().variants)
    })

    test('notifies a field of a write above it and a list of a write in a row', () => {
        const store = createFormStore(nothingRefused, defaults())
        const heard: string[] = []
        store.subscribeToField('variants', () => heard.push('variants'))
        store.subscribeToField('variants.1.name', () => heard.push('variants.1.name'))
        store.subscribeToField('variants.0.name', () => heard.push('variants.0.name'))

        store.setValue('variants.1.name', 'Gull')
        expect(heard).toEqual(['variants', 'variants.1.name'])

        heard.length = 0
        store.setValue('variants', [])
        expect(heard.sort()).toEqual(['variants', 'variants.0.name', 'variants.1.name'])
    })
})

function emptyNameRefused(values: FormValues) {
    const variants: unknown[] = Array.isArray(values.variants) ? values.variants : []
    return variants.flatMap((variant, index) => (isRecord(variant) && variant.name === ''
        ? [{ path: ['variants', index, 'name'], message: 'Varianten må ha et navn' }]
        : []))
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null
}
