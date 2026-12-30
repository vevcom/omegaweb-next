import { createFormStore } from '@/components/Form/formStore'
import { readPath } from '@/components/Form/paths'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { FormValues } from '@/components/Form/formStore'
import type { ErrorMessage } from '@/services/error'

const nothingRefused = () => []

beforeEach(() => {
    jest.useFakeTimers()
})
afterEach(() => {
    jest.useRealTimers()
})

describe('what the store holds of a value', () => {
    test('a value written over a reader takes its place, and what the form started from is then nothing unsaved', () => {
        const store = createFormStore(nothingRefused, { markdown: 'Lagret' })
        store.setReader('markdown', () => 'Skrevet')
        expect(store.unsaved()).toBe(true)

        store.setValue('markdown', 'Lagret')
        expect(store.value('markdown')).toBe('Lagret')
        expect(store.unsaved()).toBe(false)
    })

    test('a reader an unsaved field starts from leaves it unsaved', () => {
        const store = createFormStore(nothingRefused, { markdown: 'Lagret' })
        store.setReader('markdown', () => 'Skrevet')

        store.startFromReader('markdown', () => 'Skrevet')
        expect(store.unsaved()).toBe(true)
    })

    test('an error found as a field was left moves with its row, and goes with a row taken out', () => {
        const store = createFormStore(emptyNamesRefused, { rows: [{ name: 'Vanlig' }, { name: 'VIP' }] })
        store.mount('rows.0.name', '')
        store.mount('rows.1.name', '')
        store.setValue('rows.1.name', '')
        store.leave('rows.1.name')

        store.removeRow('rows', 0)
        expect(messagesAt(store, 'rows.0.name')).toEqual(['Tomt'])
        expect(messagesAt(store, 'rows.1.name')).toEqual([])

        store.removeRow('rows', 0)
        expect(messagesAt(store, 'rows.0.name')).toEqual([])
    })

    test('a field changed before the form started over is still checked as it is left', () => {
        const store = createFormStore(emptyNamesRefused, { rows: [{ name: '' }] })
        store.mount('rows.0.name', '')
        store.setValue('rows.0.name', 'Vanlig')

        store.discard()
        store.leave('rows.0.name')
        expect(messagesAt(store, 'rows.0.name')).toEqual(['Tomt'])
    })

    test('rows added one after the other each get a key of their own', () => {
        const store = createFormStore(nothingRefused, { rows: [{ name: 'Vanlig' }] })
        store.addRow('rows', { name: 'VIP' })
        store.addRow('rows', { name: 'Styret' })
        expect(new Set(store.keys('rows')).size).toBe(3)
    })

    test('a reader is still what its field holds once a submit has saved it', () => {
        let text = 'Skrevet'
        const store = createFormStore(nothingRefused, { markdown: '' })
        store.setReader('markdown', () => text)
        store.startSubmit()
        store.succeed()

        text = 'Skrevet videre'
        expect(store.value('markdown')).toBe('Skrevet videre')
    })

    test('a reader set after the form started over is not in the submit from before it', () => {
        const store = createFormStore(nothingRefused, { markdown: 'Lagret' })
        store.setReader('markdown', () => 'Sendt')
        store.startSubmit()
        store.discard()
        store.setReader('markdown', () => 'Skrevet etterpå')

        store.succeed()
        expect(store.unsaved()).toBe(true)
    })
})

describe('what is told once', () => {
    test('a change, to those who listen to the changes', () => {
        const store = createFormStore(nothingRefused, { title: 'Møte' })
        const told = jest.fn()
        store.subscribeToChanges(told)

        store.setValue('title', 'Fest')
        expect(told).toHaveBeenCalledTimes(1)
    })

    test('an error found as a field is left, to the field', () => {
        const store = createFormStore(emptyNamesRefused, { rows: [{ name: 'Vanlig' }] })
        store.mount('rows.0.name', '')
        store.setValue('rows.0.name', '')
        const told = jest.fn()
        store.subscribeToField('rows.0.name', told)

        store.leave('rows.0.name')
        expect(told).toHaveBeenCalledTimes(1)
    })

    test('an error of no field that a change raises, to those who listen to the form', () => {
        const store = createFormStore(emptyNamesRefused, { rows: [{ name: 'Vanlig' }] })
        store.mount('rows', [], 'own')
        store.refuse([])
        const told = jest.fn()
        store.subscribeToForm(told)

        store.setValue('rows.0.name', '')
        expect(store.generalErrors()).toHaveLength(1)
        expect(told).toHaveBeenCalledTimes(1)
    })
})

test('a submit saved leaves what the form has saved by itself as what a refused save puts back', async () => {
    const answers: ErrorMessage[][] = [[], [{ message: 'Nei' }]]
    const save = () => Promise.resolve(answers.shift() ?? [])
    const store = createFormStore(nothingRefused, { title: 'Møte' }, { delayMs: 1000, save }, undefined, {
        revertToDefaultsOnError: true,
    })
    store.mount('title', '')
    store.startSubmit()
    store.setValue('title', 'Lagret av seg selv')
    await store.saveUnsaved()
    store.succeed()

    store.setValue('title', 'Refusert')
    await store.saveUnsaved()
    expect(store.value('title')).toBe('Lagret av seg selv')
})

test('what a field shows by itself is unsaved once defaults are given that hold another value there', () => {
    const store = createFormStore(nothingRefused, { title: 'Møte' })
    store.setShown('building', 'Realfagbygget')
    expect(store.unsaved()).toBe(false)

    store.setValue('title', 'Fest')
    store.takeDefaults({ title: 'Møte', building: 'Hovedbygget' })
    store.setValue('title', 'Møte')
    expect(store.value('building')).toBe('Realfagbygget')
    expect(store.unsaved()).toBe(true)
})

test('an issue is shown at the nearest of the fields around what it names', () => {
    const store = createFormStore(nothingRefused, { rows: [{ name: '' }] })
    store.mount('rows', undefined)
    store.mount('rows.0', undefined)

    store.refuse([{ path: ['rows', 0, 'name'], message: 'Tomt' }])
    expect(messagesAt(store, 'rows.0')).toEqual(['Tomt'])
    expect(messagesAt(store, 'rows')).toEqual([])
})

test('a submit from no button sends nothing that the button of the submit before sent', () => {
    const store = createFormStore(nothingRefused, { title: 'Møte' })
    store.mount('title', '')
    store.submitFrom('publish', { published: true })
    expect(store.startSubmit()).toEqual({ title: 'Møte', published: true })
    expect(store.submittedFrom()).toBe('publish')
    store.refuse([])

    expect(store.startSubmit()).toEqual({ title: 'Møte' })
    expect(store.submittedFrom()).toBeUndefined()
})

function emptyNamesRefused(values: FormValues) {
    return [0, 1]
        .filter(index => readPath(values, `rows.${index}.name`) === '')
        .map(index => ({ path: ['rows', index, 'name'], message: 'Tomt' }))
}

function messagesAt(store: ReturnType<typeof createFormStore>, path: string) {
    return store.errors(path).map(issue => issue.message)
}
