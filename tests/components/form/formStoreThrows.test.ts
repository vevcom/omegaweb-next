import { createFormStore } from '@/components/Form/formStore'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import type { FormValues } from '@/components/Form/formStore'
import type { ErrorMessage } from '@/services/error'

const nothingRefused = () => []

beforeEach(() => {
    jest.useFakeTimers()
})
afterEach(() => {
    jest.useRealTimers()
})

test('a soft check that throws on a change does not run again as a field is mounted', () => {
    const softCheck = throwingSoftCheck()
    const store = createFormStore(nothingRefused, { title: 'Møte' }, undefined, softCheck)
    store.mount('title', '')

    softCheck.throwsNext()
    expect(() => store.setValue('title', 'Fest')).toThrow('Sjekken')
    softCheck.throwsNext()
    expect(() => store.mount('place', undefined)).not.toThrow()
})

test('defaults given are what the form starts from also when a reader throws as they are taken', () => {
    const store = createFormStore(nothingRefused, { title: 'Møte', markdown: '' })
    store.setReader('markdown', () => {
        throw new Error('Leseren')
    })

    expect(() => store.takeDefaults({ title: 'Fest', markdown: '' })).toThrow('Leseren')
    expect(store.savedValue('title')).toBe('Fest')
})

test('a change the soft check throws on while a save is under way is sent once it has been answered', async () => {
    const server = answeredByHand()
    const softCheck = throwingSoftCheck()
    const store = createFormStore(nothingRefused, {}, { delayMs: 1000, save: server.save }, softCheck)
    store.mount('title', '')
    store.setValue('title', 'gammel')
    const saving = store.saveUnsaved()

    softCheck.throwsNext()
    expect(() => store.setValue('title', 'ny')).toThrow('Sjekken')
    server.answer([])
    await saving
    expect(store.saveStatus()).toBe('unsaved')

    void store.saveUnsaved()
    expect(server.save).toHaveBeenLastCalledWith({ title: 'ny' })
})

test('a form saves itself again after the soft check threw as a refused save put back what it held', async () => {
    const server = answeredByHand()
    const softCheck = throwingSoftCheck()
    const store = createFormStore(nothingRefused, {}, { delayMs: 1000, save: server.save }, softCheck, {
        revertToDefaultsOnError: true,
    })
    store.mount('title', '')
    store.setValue('title', 'refusert')
    const saving = store.saveUnsaved()

    softCheck.throwsNext()
    server.answer([{ message: 'Nei' }])
    await expect(saving).rejects.toThrow('Sjekken')

    store.setValue('title', 'ny')
    void store.saveUnsaved()
    expect(server.save).toHaveBeenLastCalledWith({ title: 'ny' })
})

function throwingSoftCheck() {
    let throws = false
    return {
        keys: ['title'],
        issues: () => {
            if (!throws) return []
            throws = false
            throw new Error('Sjekken')
        },
        settle: (sent: FormValues) => sent,
        throwsNext: () => {
            throws = true
        },
    }
}

function answeredByHand() {
    const waiting: ((refusal: ErrorMessage[]) => void)[] = []
    return {
        save: jest.fn<(values: FormValues) => Promise<ErrorMessage[]>>(() => new Promise(resolve => {
            waiting.push(resolve)
        })),
        answer: (refusal: ErrorMessage[]) => waiting.shift()?.(refusal),
    }
}
