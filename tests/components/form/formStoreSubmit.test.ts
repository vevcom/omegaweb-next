import { createFormStore } from '@/components/Form/formStore'
import { describe, expect, test } from '@jest/globals'

const nothingRefused = () => []
const taken = { path: ['quote'], message: 'Sitatet er tatt' }

describe('a list sent in parts', () => {
    const sending = () => {
        const store = createFormStore(nothingRefused, { names: [] })
        store.mount('names', [])
        store.setValue('names', ['a', 'b', 'a', 'c'])
        store.startSubmit()
        return store
    }

    test('holds what is not sent yet, each item sent taken out once', () => {
        const store = sending()

        store.takeSent('names', ['a', 'b'])
        expect(store.value('names')).toEqual(['a', 'c'])

        store.refuse([{ message: 'Nettverket svarte ikke' }])
        expect(store.startSubmit()).toEqual({ names: ['a', 'c'] })
    })

    test('keeps an item not sent that was moved before those sent meanwhile', () => {
        const store = sending()

        store.moveRows('names', [...store.keys('names')].reverse())
        store.takeSent('names', ['a', 'b'])

        expect(store.value('names')).toEqual(['c', 'a'])
    })

    test('has nothing unsaved once every part is sent, and starts from the empty list', () => {
        const store = sending()

        store.takeSent('names', ['a', 'b'])
        store.takeSent('names', ['a', 'c'])
        store.succeed()

        expect(store.unsaved()).toBe(false)
        expect(store.savedValue('names')).toEqual([])
    })

    test('keeps an item added while it is sent, as unsaved', () => {
        const store = sending()

        store.addRow('names', 'd')
        store.takeSent('names', ['a', 'b'])
        store.takeSent('names', ['a', 'c'])
        store.succeed()

        expect(store.value('names')).toEqual(['d'])
        expect(store.unsaved()).toBe(true)
    })
})

test.each([
    { refusal: 'refuse', left: 'Start', unsaved: false },
    { refusal: 'refuseSaved', left: 'Endret', unsaved: true },
] as const)('in a form that reverts, $refusal shows why and leaves "$left"', ({ refusal, left, unsaved }) => {
    const store = createFormStore(
        nothingRefused,
        { quote: 'Start' },
        undefined,
        undefined,
        { revertToDefaultsOnError: true },
    )
    store.mount('quote', '')
    store.setValue('quote', 'Endret')
    store.startSubmit()

    store[refusal]([taken])

    expect(store.value('quote')).toBe(left)
    expect(store.unsaved()).toBe(unsaved)
    expect(store.errors('quote')).toEqual([taken])
    expect(store.refusals()).toBe(1)
    expect(store.startSubmit()).toEqual({ quote: left })
})

test('a press released after its submit was refused leaves the refusal at the field the press left', () => {
    const store = createFormStore(nothingRefused, { quote: 'Start' })
    store.mount('quote', '')
    store.setValue('quote', 'Endret')
    store.pressSubmit()
    store.leave('quote')
    store.startSubmit()
    store.refuse([taken])

    store.releaseSubmit()

    expect(store.errors('quote')).toEqual([taken])
})

test('a field left during one press is not checked by the release of the next, once it has been typed in since', () => {
    const store = createFormStore(({ quote }) => (quote === '' ? [taken] : []), { quote: 'Start' })
    store.mount('quote', '')
    store.setValue('quote', 'Endret')
    store.pressSubmit()
    store.leave('quote')
    store.releaseSubmit()

    store.setValue('quote', '')
    store.pressSubmit()
    store.releaseSubmit()

    expect(store.errors('quote')).toEqual([])
})

test('the first defaults given again after others are what discard puts back, with something unsaved all the while', () => {
    const store = createFormStore(nothingRefused, { quote: 'Start' })
    store.mount('quote', '')
    store.setValue('quote', 'Endret')

    store.takeDefaults({ quote: 'Endret et annet sted' })
    store.takeDefaults({ quote: 'Start' })
    expect(store.value('quote')).toBe('Endret')

    store.discard()
    expect(store.value('quote')).toBe('Start')
})

test('defaults given while a submit is under way leave what was typed since, which its success leaves unsaved', () => {
    const store = createFormStore(nothingRefused, { quote: 'Start', author: 'Sokrates' })
    store.mount('quote', '')
    store.mount('author', '')
    store.setValue('quote', 'Sendt')
    store.startSubmit()
    store.setValue('author', 'Platon')

    store.takeDefaults({ quote: 'Endret et annet sted', author: 'Sokrates' })
    expect(store.value('quote')).toBe('Sendt')
    expect(store.savedValue('quote')).toBe('Endret et annet sted')

    store.succeed()
    expect(store.savedValue('quote')).toBe('Sendt')
    expect(store.unsaved()).toBe(true)
    expect(store.takesSubmit()).toBe(true)

    store.discard()
    expect([store.value('quote'), store.value('author')]).toEqual(['Sendt', 'Sokrates'])
})
