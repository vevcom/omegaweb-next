import { createFormStore } from '@/components/Form/Declared/formStore'
import { RowContext } from '@/components/Form/Declared/rowContext'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { createContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Autosave, FormStore } from '@/components/Form/Declared/formStore'
import type React from 'react'

type Option = { value: string | number | null, label: string }

const nothingRefused = () => []

// A render on the server runs no effect, and a field mounts and a select writes in one, so each effect is run as it is
// rendered. The field is imported after the mock, since an import at the top is run before it.
jest.mock('react', () => ({
    ...jest.requireActual<typeof React>('react'),
    useEffect: (effect: () => void) => {
        effect()
    },
    useLayoutEffect: (effect: () => void) => {
        effect()
    },
}))
const loading = Promise.all([import('@/components/Form/Declared/Field'), import('@/components/Form/Declared/Kinds/kinds')])
const OwnStoreContext = createContext<FormStore | null>(null)
let Field: ReturnType<typeof makeFieldOf>

beforeAll(async () => {
    Field = makeFieldOf(await loading)
})

const floors = (...numbers: number[]) => numbers.map(floor => ({ value: floor, label: `${floor}. etasje` }))

describe('a select of a declared form', () => {
    test('with no value yet starts at its first option, which is sent and marks nothing unsaved', () => {
        const store = createFormStore(nothingRefused)
        renderSelect(store, 'floor', floors(1, 2, 3))

        expect(store.value('floor')).toBe(1)
        expect(store.unsaved()).toBe(false)
        expect(store.startSubmit()).toEqual({ floor: 1 })
    })

    test('starts at its first option, also none, when it starts from a value none of its options has', () => {
        const store = createFormStore(nothingRefused, { floor: 7, groupId: 4 })
        renderSelect(store, 'floor', floors(1, 2))
        renderSelect(store, 'groupId', [{ value: null, label: 'Meg selv' }, { value: 5, label: 'Vevcom' }])

        expect(store.startSubmit()).toEqual({ floor: 1, groupId: null })
        expect(store.unsaved()).toBe(false)
    })

    test('leaves what the form started from as it was, which the soft check reads', () => {
        const startedFromSeen: unknown[] = []
        const store = createFormStore(nothingRefused, { accountId: 5 }, undefined, {
            keys: ['accountId'],
            issues: (_, startedFrom) => {
                startedFromSeen.push(startedFrom.accountId)
                return []
            },
            settle: sent => sent,
        })
        renderSelect(store, 'accountId', [{ value: null, label: 'Velg konto' }, { value: 7, label: 'Konto 7' }])

        expect(store.value('accountId')).toBeNull()
        expect(store.savedValue('accountId')).toBe(5)
        expect(startedFromSeen.at(-1)).toBe(5)
        expect(store.unsaved()).toBe(false)
    })

    test('marks nothing unsaved by its start while what the form started from there stays as it was', () => {
        const store = createFormStore(nothingRefused, { name: 'a', floor: 7 })
        store.mount('name', '')
        renderSelect(store, 'floor', floors(1, 2))
        store.setValue('name', 'b')

        store.takeDefaults({ name: 'c', floor: 7 })
        store.setValue('name', 'c')
        expect(store.unsaved()).toBe(false)

        store.setValue('name', 'x')
        store.takeDefaults({ name: 'd', floor: 2 })
        store.setValue('name', 'd')
        expect(store.unsaved()).toBe(true)
    })

    test('keeps a value its options have, and writes nothing while it has no options', () => {
        const store = createFormStore(nothingRefused, { floor: 2 })
        renderSelect(store, 'floor', floors(1, 2))
        renderSelect(store, 'room', [])

        expect(store.value('floor')).toBe(2)
        expect(store.value('room')).toBeUndefined()
    })

    test('starts at the first of options that arrive later, while nothing is unsaved', () => {
        const store = createFormStore(nothingRefused)
        renderSelect(store, 'floor', [])
        renderSelect(store, 'floor', floors(4, 5))

        expect(store.value('floor')).toBe(4)
        expect(store.unsaved()).toBe(false)
    })

    test('following a change of another field writes its first option as a change, which discard puts back', () => {
        const floorsOf: Record<string, Option[]> = { Realfagbygget: floors(1, 2), Stripa: floors(3, 4) }
        const store = createFormStore(nothingRefused, { building: 'Realfagbygget', floor: 2 })
        store.mount('building', '')
        renderSelect(store, 'floor', floorsOf.Realfagbygget)

        store.setValue('building', 'Stripa')
        renderSelect(store, 'floor', floorsOf.Stripa)
        expect(store.value('floor')).toBe(3)
        expect(store.unsaved()).toBe(true)

        store.discard()
        renderSelect(store, 'floor', floorsOf.Realfagbygget)
        expect(store.startSubmit()).toEqual({ building: 'Realfagbygget', floor: 2 })
        expect(store.unsaved()).toBe(false)
    })

    test('shown by a change starts at its first option, so hiding it again leaves nothing unsaved', () => {
        const store = createFormStore(nothingRefused, { indefiniteDate: true })
        store.mount('indefiniteDate', false)
        store.setValue('indefiniteDate', false)
        renderSelect(store, 'groupId', [{ value: null, label: 'Meg selv' }, { value: 5, label: 'Vevcom' }])
        expect(store.value('groupId')).toBeNull()

        store.setValue('indefiniteDate', true)
        expect(store.unsaved()).toBe(false)
    })

    test('shown by a change from a value none of its options has is a change, which hiding it does not take back', () => {
        const store = createFormStore(nothingRefused, { toggle: false, kind: 'x' })
        store.mount('toggle', false)
        store.setValue('toggle', true)
        renderSelect(store, 'kind', [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }])

        store.setValue('toggle', false)
        expect(store.unsaved()).toBe(true)
    })

    test('after a save of the value it was shown for, marks nothing unsaved, and a later choice is a change', () => {
        const floorsOf: Record<string, Option[]> = { Stripa: floors(1, 2), Realfagbygget: floors(1, 9) }
        const store = createFormStore(nothingRefused, { building: 'Stripa', floor: 9 })
        store.mount('building', '')
        renderSelect(store, 'floor', floorsOf.Stripa)
        store.setValue('building', 'Realfagbygget')
        renderSelect(store, 'floor', floorsOf.Realfagbygget)
        store.setValue('floor', 9)

        expect(store.startSubmit()).toEqual({ building: 'Realfagbygget', floor: 9 })
        store.succeed()
        expect(store.unsaved()).toBe(false)

        store.setValue('floor', 1)
        expect(store.unsaved()).toBe(true)
    })

    test('in a row of a list starts at its first option, and in a row added that row is what is unsaved', () => {
        const store = createFormStore(nothingRefused, { rows: [{ floor: 9 }] })
        store.mount('rows', undefined, 'own')
        renderSelect(store, 'rows.floor', floors(1, 2), 'rows.0')
        expect(store.value('rows.0.floor')).toBe(1)
        expect(store.unsaved()).toBe(false)

        store.addRow('rows', {})
        renderSelect(store, 'rows.floor', floors(1, 2), 'rows.1')
        expect(store.startSubmit()).toEqual({ rows: [{ floor: 1 }, { floor: 1 }] })
        store.discard()
        renderSelect(store, 'rows.floor', floors(1, 2), 'rows.0')
        expect(store.value('rows')).toEqual([{ floor: 1 }])
        expect(store.unsaved()).toBe(false)
    })
})

describe('a select of a form that saves itself', () => {
    beforeEach(() => {
        jest.useFakeTimers()
    })
    afterEach(() => {
        jest.useRealTimers()
    })

    test('does not save the option it starts at on its own', async () => {
        const save = jest.fn(() => Promise.resolve([]))
        const store = createFormStore(nothingRefused, { floor: 7 }, { delayMs: 1000, save })
        renderSelect(store, 'floor', floors(1, 2))
        await jest.advanceTimersByTimeAsync(5000)

        expect(store.value('floor')).toBe(1)
        expect(store.saveStatus()).toBe('untouched')
        expect(save).not.toHaveBeenCalled()
    })

    test('after a save, does not save or mark unsaved the option it moves to when its options change', async () => {
        const save = jest.fn<Autosave['save']>(() => Promise.resolve([]))
        const store = createFormStore(nothingRefused, { name: 'a', floor: 2 }, { delayMs: 1000, save })
        store.mount('name', '')
        renderSelect(store, 'floor', floors(1, 2))
        store.setValue('name', 'b')
        await jest.advanceTimersByTimeAsync(2000)
        expect(save).toHaveBeenCalledTimes(1)

        renderSelect(store, 'floor', floors(1, 3))
        await jest.advanceTimersByTimeAsync(5000)

        expect(store.value('floor')).toBe(1)
        expect(store.saveStatus()).toBe('saved')
        expect(save).toHaveBeenCalledTimes(1)
    })

    test('saves the option it moves to with the change its options follow, in one save', async () => {
        const save = jest.fn<Autosave['save']>(() => Promise.resolve([]))
        const floorsOf: Record<string, Option[]> = { Realfagbygget: floors(1, 2), Stripa: floors(3, 4) }
        const store = createFormStore(nothingRefused, { building: 'Realfagbygget', floor: 2 }, { delayMs: 1000, save })
        store.mount('building', '')
        renderSelect(store, 'floor', floorsOf.Realfagbygget)

        store.setValue('building', 'Stripa')
        renderSelect(store, 'floor', floorsOf.Stripa)
        await jest.advanceTimersByTimeAsync(5000)

        expect(save.mock.calls).toEqual([[{ building: 'Stripa', floor: 3 }]])
        expect(store.saveStatus()).toBe('saved')
    })

    test('saves the option it moves to when its options arrive while the change they follow is being saved', async () => {
        const answers: ((issues: []) => void)[] = []
        const save = jest.fn<Autosave['save']>(() => new Promise(resolve => {
            answers.push(resolve)
        }))
        const store = createFormStore(nothingRefused, { building: 'G', floor: 1 }, { delayMs: 1000, save })
        store.mount('building', '')
        renderSelect(store, 'floor', floors(1, 2))
        store.setValue('building', 'R')
        renderSelect(store, 'floor', [])
        await jest.advanceTimersByTimeAsync(1000)
        expect(store.saveStatus()).toBe('saving')

        renderSelect(store, 'floor', floors(9, 10))
        answers[0]([])
        await jest.advanceTimersByTimeAsync(2000)
        answers[1]([])
        await jest.advanceTimersByTimeAsync(0)

        expect(save.mock.calls).toEqual([[{ building: 'R', floor: 1 }], [{ building: 'R', floor: 9 }]])
        expect(store.saveStatus()).toBe('saved')
    })
})

function renderSelect(store: FormStore, name: string, options: Option[], rowPath?: string) {
    const select = <OwnStoreContext.Provider value={store}>
        <Field kind="select" name={name} label="Etasje" options={options} />
    </OwnStoreContext.Provider>
    const rows = [{ list: name.split('.')[0], path: rowPath ?? '' }]
    const row = { rows, index: 0, count: 1, remove: jest.fn(), handle: null }
    renderToStaticMarkup(rowPath ? <RowContext.Provider value={row}>{select}</RowContext.Provider> : select)
}

function makeFieldOf([{ makeField }, { kinds }]: Awaited<typeof loading>) {
    return makeField(OwnStoreContext, kinds)
}
