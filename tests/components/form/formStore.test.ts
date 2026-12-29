import { createFormStore } from '@/components/Form/formStore'
import { submitterStateOf } from '@/components/Form/submitterContext'
import { defineSoftCheck, softIssuesOf } from '@/services/softCheck'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { FormStore, FormValues } from '@/components/Form/formStore'
import type { ErrorMessage } from '@/services/error'

const nothingRefused = () => []

const requiresMarkdown = (values: FormValues) => (
    typeof values.markdown === 'string' ? [] : [{ path: ['markdown'], message: 'Påkrevd' }]
)

describe('the store of a declared form', () => {
    test('submits the values of the mounted fields only', () => {
        const store = createFormStore(nothingRefused)
        store.mount('quote', '')
        store.mount('author', '')
        const unmount = store.mount('gone', '')
        store.setValue('quote', 'Det ordner seg')
        store.setValue('gone', 'ikke med')
        unmount()

        expect(store.startSubmit()).toEqual({ quote: 'Det ordner seg', author: '' })
    })

    test('a field starts as its default value, and as the empty value of its kind without one', () => {
        const store = createFormStore(nothingRefused, { building: 'Realfagbygget', gone: 'ikke med' })
        store.mount('building', '')
        store.mount('floor', undefined)

        expect(store.value('building')).toBe('Realfagbygget')
        expect(store.startSubmit()).toEqual({ building: 'Realfagbygget', floor: undefined })
    })

    test('shows an issue at the field it names, and with the general ones when no mounted field has that name', () => {
        const store = createFormStore(nothingRefused)
        store.mount('quote', '')

        store.refuse([
            { path: ['quote'], message: 'Sitatet kan ikke være tomt' },
            { path: ['author'], message: 'Noen må siteres' },
            { message: 'Du har ikke tilgang' },
        ])

        expect(store.errors('quote').map(issue => issue.message)).toEqual(['Sitatet kan ikke være tomt'])
        expect(store.errors('author')).toEqual([])
        expect(store.generalErrors().map(issue => issue.message)).toEqual(['Noen må siteres', 'Du har ikke tilgang'])
    })

    test('notifies the subscribers of the field whose value is set, and of no other', () => {
        const store = createFormStore(nothingRefused)
        store.mount('quote', '')
        store.mount('author', '')
        const [quote, author, form] = [jest.fn(), jest.fn(), jest.fn()]
        store.subscribeToField('quote', quote)
        store.subscribeToField('author', author)
        store.subscribeToForm(form)

        store.setValue('quote', 'Det ordner seg')

        expect(store.value('quote')).toBe('Det ordner seg')
        expect(quote).toHaveBeenCalledTimes(1)
        expect(author).not.toHaveBeenCalled()
        expect(form).not.toHaveBeenCalled()
    })

    test('checks a field that is left only once its value has been set', () => {
        const store = createFormStore(values => (values.quote === '' ? [{ path: ['quote'], message: 'Tomt' }] : []))
        store.mount('quote', '')

        store.leave('quote')
        expect(store.errors('quote')).toEqual([])

        store.setValue('quote', '')
        store.leave('quote')
        expect(store.errors('quote').map(issue => issue.message)).toEqual(['Tomt'])
    })

    test('does not check a field left by pressing the submit button, so its error stays until the submit checks', () => {
        const store = createFormStore(values => (values.quote === '' ? [{ path: ['quote'], message: 'Tomt' }] : []))
        store.mount('quote', '')
        store.setValue('quote', '')
        store.leave('quote')

        store.setValue('quote', 'Det ordner seg')
        store.pressSubmit()
        store.leave('quote')
        expect(store.errors('quote').map(issue => issue.message)).toEqual(['Tomt'])

        expect(store.startSubmit()).toEqual({ quote: 'Det ordner seg' })
        store.releaseSubmit()
        expect(store.errors('quote')).toEqual([])
    })

    test('checks a field left by a press of the submit button that is released with no submit', () => {
        const store = createFormStore(values => (values.quote === '' ? [{ path: ['quote'], message: 'Tomt' }] : []))
        store.mount('quote', '')
        store.mount('author', '')
        store.setValue('quote', '')
        store.setValue('author', 'Sokrates')

        store.pressSubmit()
        store.leave('quote')
        store.leave('author')
        expect(store.errors('quote')).toEqual([])

        store.releaseSubmit()
        expect(store.errors('quote').map(issue => issue.message)).toEqual(['Tomt'])
        expect(store.errors('author')).toEqual([])
    })

    test('checks a field left after the press of the submit button is released, as before', () => {
        const store = createFormStore(values => (values.quote === '' ? [{ path: ['quote'], message: 'Tomt' }] : []))
        store.mount('quote', '')
        store.pressSubmit()
        store.releaseSubmit()

        store.setValue('quote', '')
        store.leave('quote')
        expect(store.errors('quote').map(issue => issue.message)).toEqual(['Tomt'])
    })

    test('starts no second submit while one is under way, or while its success shows', () => {
        const store = createFormStore(nothingRefused)
        store.mount('quote', '')

        expect(store.startSubmit()).toEqual({ quote: '' })
        expect(store.startSubmit()).toBeUndefined()

        store.succeed()
        expect(store.startSubmit()).toBeUndefined()

        store.clearSuccess()
        expect(store.startSubmit()).toEqual({ quote: '' })
    })

    test('submits a change made while the success of the last submit shows, whose check mark then goes', () => {
        const store = createFormStore(nothingRefused)
        store.mount('quote', '')
        store.startSubmit()
        store.succeed()

        store.setValue('quote', 'Det ordner seg')
        expect(store.submitState()).toBe('idle')
        expect(store.startSubmit()).toEqual({ quote: 'Det ordner seg' })
    })

    test('submits what was typed while the last submit was under way, also from a button, as its success shows', () => {
        const store = createFormStore(nothingRefused)
        store.mount('quote', '')
        store.startSubmit()
        store.setValue('quote', 'Det ordner seg')
        store.succeed()
        expect(store.submitState()).toBe('succeeded')

        store.submitFrom('publish', { published: true })
        expect(store.submittedFrom()).toBe('publish')
        expect(store.startSubmit()).toEqual({ quote: 'Det ordner seg', published: true })
    })

    test('takes no second submit as its success shows when only the defaults given have moved since', () => {
        const store = createFormStore(nothingRefused, { places: '1' })
        store.mount('places', '')
        store.startSubmit()
        store.takeDefaults({ places: '2' })
        store.succeed()

        expect(store.value('places')).toBe('2')
        expect(store.startSubmit()).toBeUndefined()
    })

    test('takes no second submit as its success shows when only what a field shows by itself has moved since', () => {
        const store = createFormStore(nothingRefused, { group: 'a', order: 1 })
        store.mount('group', '')
        store.mount('order', undefined)
        store.setValue('group', 'b')
        store.startSubmit()
        store.setShown('order', 2)
        store.succeed()

        store.setShown('order', 3)
        expect(store.submitState()).toBe('succeeded')
        expect(store.startSubmit()).toBeUndefined()
    })

    test.each<[string, (store: FormStore) => void]>([
        ['the defaults given hold it', store => store.takeDefaults({ quote: 'b' })],
        ['the field shows what was sent by itself', store => store.setShown('quote', 'a')],
    ])('what was typed during a submit is told to be no longer taken, as its success shows, once %s', (_, settle) => {
        const store = savedAs('a', held => held.setValue('quote', 'b'))
        const told = lastToldOf(store)
        expect(told.takesSubmit).toBe(true)

        settle(store)
        expect([store.submitState(), store.takesSubmit(), told.takesSubmit]).toEqual(['succeeded', false, false])
    })

    test('a reader set during a submit is told to be no longer taken once the defaults hold what it reads', () => {
        const store = savedAs('a', held => held.setReader('quote', () => 'a'))
        const told = lastToldOf(store)
        expect(told.takesSubmit).toBe(true)

        store.takeDefaults({ quote: 'a' })
        expect([store.submitState(), store.takesSubmit(), told.takesSubmit]).toEqual(['succeeded', false, false])
    })

    test('a date that is no instant, which an emptied date field holds, is saved as any value is', () => {
        const store = createFormStore(nothingRefused, { paymentStart: new Date('2026-12-01T12:00:00Z') })
        store.mount('paymentStart', undefined)
        store.setValue('paymentStart', new Date(NaN))
        expect(store.unsaved()).toBe(true)

        store.startSubmit()
        store.succeed()
        expect(store.unsaved()).toBe(false)
    })

    test('a reader typed in keeps what is typed when other defaults are given, and discard puts them back', () => {
        const store = createFormStore(requiresMarkdown, { markdown: 'Start' })
        store.mount('markdown', '')

        store.setReader('markdown', () => 'Start ulagret')
        store.takeDefaults({ markdown: 'Endret et annet sted' })
        expect(store.value('markdown')).toBe('Start ulagret')
        expect(store.generation()).toBe(0)

        store.discard()
        expect(store.value('markdown')).toBe('Endret et annet sted')
        expect(store.unsaved()).toBe(false)
        expect(store.generation()).toBe(1)
    })

    test('a reader submitted is saved, and one typed in while the submit is under way is not', () => {
        const store = createFormStore(requiresMarkdown, { markdown: 'Start' })
        store.mount('markdown', '')
        let typed = 'Start sendt'
        store.setReader('markdown', () => typed)

        expect(store.startSubmit()).toEqual({ markdown: 'Start sendt' })
        store.succeed()
        expect(store.unsaved()).toBe(false)

        store.clearSuccess()
        store.startSubmit()
        typed = 'Start sendt, og mer'
        store.setReader('markdown', () => typed)
        store.succeed()
        expect(store.unsaved()).toBe(true)
    })
})

describe('a form that saves itself', () => {
    beforeEach(() => {
        jest.useFakeTimers()
    })
    afterEach(() => {
        jest.useRealTimers()
    })

    test('saves a second after the last change, one save at a time, and then the newest values', async () => {
        const server = answeredByHand()
        const store = createFormStore(nothingRefused, {}, { delayMs: 1000, save: server.save })
        store.mount('markdown', '')

        store.setValue('markdown', 'H')
        await jest.advanceTimersByTimeAsync(500)
        store.setValue('markdown', 'He')
        await jest.advanceTimersByTimeAsync(999)
        expect(server.sent).toEqual([])
        await jest.advanceTimersByTimeAsync(1)
        expect(server.sent).toEqual([{ markdown: 'He' }])
        expect(store.saveStatus()).toBe('saving')

        store.setValue('markdown', 'Hei')
        await jest.advanceTimersByTimeAsync(1000)
        store.setValue('markdown', 'Hei!')
        store.leave('markdown')
        expect(server.sent).toEqual([{ markdown: 'He' }])

        await server.answer([])
        expect(server.sent).toEqual([{ markdown: 'He' }, { markdown: 'Hei!' }])
        expect(store.saveStatus()).toBe('saving')
        await server.answer([])
        expect(store.saveStatus()).toBe('saved')
        await jest.advanceTimersByTimeAsync(5000)
        expect(server.sent).toHaveLength(2)
    })

    test('starts over from defaults given after it saved, which hold what was changed elsewhere meanwhile', async () => {
        const server = answeredByHand()
        const store = createFormStore(nothingRefused, { ids: [1, 2, 3, 4] }, { delayMs: 1000, save: server.save })
        store.mount('ids', [])

        store.setValue('ids', [2, 1, 3, 4])
        store.leave('ids')
        await server.answer([])
        store.takeDefaults({ ids: [2, 1, 3] })
        expect(store.value('ids')).toEqual([2, 1, 3])
        expect(store.unsaved()).toBe(false)

        store.setValue('ids', [1, 2, 3])
        store.leave('ids')
        expect(server.sent.at(-1)).toEqual({ ids: [1, 2, 3] })
    })

    test('an answer to a save of older values does not speak for newer ones', async () => {
        const server = answeredByHand()
        const store = createFormStore(nothingRefused, {}, { delayMs: 1000, save: server.save })
        store.mount('markdown', '')

        store.setValue('markdown', 'gammel')
        store.leave('markdown')
        store.setValue('markdown', 'ny')
        await server.answer([{ path: ['markdown'], message: 'For lang' }])

        expect(store.saveStatus()).toBe('unsaved')
        expect(store.errors('markdown')).toEqual([])

        await jest.advanceTimersByTimeAsync(1000)
        expect(server.sent).toEqual([{ markdown: 'gammel' }, { markdown: 'ny' }])
        await server.answer([])
        expect(store.saveStatus()).toBe('saved')
    })

    test('a failed save stays unsaved until the next change or leave, which try again', async () => {
        const server = answeredByHand()
        const store = createFormStore(nothingRefused, {}, { delayMs: 1000, save: server.save })
        store.mount('markdown', '')

        store.setValue('markdown', 'tekst')
        store.leave('markdown')
        await server.answer([{ message: 'Avsnittet blir for stort.' }])
        expect(store.saveStatus()).toBe('failed')
        expect(store.generalErrors().map(issue => issue.message)).toEqual(['Avsnittet blir for stort.'])

        await jest.advanceTimersByTimeAsync(60_000)
        expect(server.sent).toHaveLength(1)

        store.leave('markdown')
        expect(server.sent).toHaveLength(2)
        await server.answer([{ message: 'Avsnittet blir for stort.' }])
        expect(store.saveStatus()).toBe('failed')

        store.setValue('markdown', 'kortere')
        expect(store.saveStatus()).toBe('unsaved')
        await jest.advanceTimersByTimeAsync(1000)
        expect(server.sent.at(-1)).toEqual({ markdown: 'kortere' })
        await server.answer([])
        expect(store.saveStatus()).toBe('saved')
        expect(store.generalErrors()).toEqual([])
    })

    test('a change made while a save is under way is sent when the form is taken away before it answers', async () => {
        const server = answeredByHand()
        const store = createFormStore(requiresMarkdown, {}, { delayMs: 1000, save: server.save })
        const unmountField = store.mount('markdown', '')

        store.setValue('markdown', 'A')
        await jest.advanceTimersByTimeAsync(1000)
        store.setValue('markdown', 'AB')
        // React cleans up the submitter before the fields inside it.
        void store.saveUnsaved()
        unmountField()
        await server.answer([])

        expect(server.sent).toEqual([{ markdown: 'A' }, { markdown: 'AB' }])
        await server.answer([])
        expect(store.saveStatus()).toBe('saved')
    })

    test('a value given by a reader is read when it is saved, and not as it changes', async () => {
        const server = answeredByHand()
        const store = createFormStore(requiresMarkdown, {}, { delayMs: 1000, save: server.save })
        const unmountField = store.mount('markdown', '')
        let typed = 'A'
        const read = jest.fn(() => typed)

        store.setReader('markdown', read)
        typed = 'AB'
        store.setReader('markdown', read)
        expect(read).not.toHaveBeenCalled()
        await jest.advanceTimersByTimeAsync(1000)
        expect(server.sent).toEqual([{ markdown: 'AB' }])

        typed = 'ABC'
        store.setReader('markdown', read)
        void store.saveUnsaved()
        unmountField()
        typed = 'what a destroyed editor reads'
        await server.answer([])
        expect(server.sent).toEqual([{ markdown: 'AB' }, { markdown: 'ABC' }])
    })

    test('a save that rejects has failed, and the next leave tries again', async () => {
        const sent: FormValues[] = []
        const store = createFormStore(requiresMarkdown, {}, {
            delayMs: 1000,
            save: values => {
                sent.push(values)
                return sent.length === 1 ? Promise.reject(new Error('Nettverket svarte ikke')) : Promise.resolve([])
            },
        })
        store.mount('markdown', '')

        store.setValue('markdown', 'første')
        await store.saveUnsaved()
        expect(store.saveStatus()).toBe('failed')
        expect(store.generalErrors().map(issue => issue.message)).toEqual(['En ukjent feil har oppstått'])

        store.leave('markdown')
        await jest.advanceTimersByTimeAsync(0)
        expect(sent).toEqual([{ markdown: 'første' }, { markdown: 'første' }])
        expect(store.saveStatus()).toBe('saved')
    })

    test('a value a field starts from by a reader is submitted, and marks nothing unsaved', async () => {
        const server = answeredByHand()
        const store = createFormStore(requiresMarkdown, {}, { delayMs: 1000, save: server.save })
        store.mount('markdown', '')
        const read = jest.fn(() => 'fra html')

        store.startFromReader('markdown', read)
        store.leave('markdown')
        await jest.advanceTimersByTimeAsync(5000)

        expect(server.sent).toEqual([])
        expect(store.saveStatus()).toBe('untouched')
        expect(store.unsaved()).toBe(false)
        expect(read).not.toHaveBeenCalled()
        expect(store.startSubmit()).toEqual({ markdown: 'fra html' })

        store.takeDefaults({ markdown: 'lagret et annet sted' })
        expect(store.generation()).toBe(1)
    })

    test('a reader keeps what is typed through a save and the defaults of its refresh, renders nothing anew', async () => {
        const server = answeredByHand()
        const store = createFormStore(requiresMarkdown, { markdown: 'Start' }, { delayMs: 1000, save: server.save })
        store.mount('markdown', '')
        let typed = 'Start'
        const type = (text: string) => {
            typed += text
            store.setReader('markdown', () => typed)
        }

        type(' Først.')
        await jest.advanceTimersByTimeAsync(1000)
        await server.answer([])
        store.takeDefaults({ markdown: 'Start Først.' })
        expect(store.generation()).toBe(0)
        expect(store.unsaved()).toBe(false)

        type(' Så.')
        await jest.advanceTimersByTimeAsync(1000)
        type(' Tre.')
        await server.answer([])
        store.takeDefaults({ markdown: 'Start Først. Så.' })
        expect(store.generation()).toBe(0)
        expect(store.value('markdown')).toBe('Start Først. Så. Tre.')
        expect(store.unsaved()).toBe(true)

        await jest.advanceTimersByTimeAsync(1000)
        expect(server.sent.at(-1)).toEqual({ markdown: 'Start Først. Så. Tre.' })
        await server.answer([])
        store.takeDefaults({ markdown: 'Start Først. Så. Tre.' })
        expect(store.generation()).toBe(0)
        expect(store.unsaved()).toBe(false)

        store.takeDefaults({ markdown: 'Endret et annet sted' })
        expect(store.generation()).toBe(1)
        expect(store.value('markdown')).toBe('Endret et annet sted')
    })

    test('a reader typed back to what was saved is settled by the same defaults given again', async () => {
        const server = answeredByHand()
        const store = createFormStore(requiresMarkdown, { markdown: 'Start' }, { delayMs: 1000, save: server.save })
        store.mount('markdown', '')

        store.setReader('markdown', () => 'Start To.')
        store.setReader('markdown', () => 'Start')
        await jest.advanceTimersByTimeAsync(1000)
        expect(server.sent.at(-1)).toEqual({ markdown: 'Start' })
        await server.answer([])
        store.takeDefaults({ markdown: 'Start' })
        expect(store.unsaved()).toBe(false)

        store.takeDefaults({ markdown: 'Endret av en annen bruker.' })
        expect(store.generation()).toBe(1)
        expect(store.value('markdown')).toBe('Endret av en annen bruker.')
    })

    test('a file saved is held no more, nor sent by a save asked for meanwhile, unless another was picked', async () => {
        const server = answeredByHand()
        const store = createFormStore(nothingRefused, {}, { delayMs: 1000, save: server.save })
        store.mount('name', '')
        store.mount('imageFile', undefined)
        const picture = new File(['bilde'], 'flair.png', { type: 'image/png' })
        const next = new File(['neste'], 'neste.png', { type: 'image/png' })

        store.setValue('imageFile', picture)
        store.leave('imageFile')
        store.setValue('name', 'Gull')
        await jest.advanceTimersByTimeAsync(1000)
        await server.answer([])
        expect(server.sent).toEqual([{ name: '', imageFile: picture }, { name: 'Gull', imageFile: undefined }])
        expect(store.value('imageFile')).toBeUndefined()

        await server.answer([])
        store.setValue('imageFile', picture)
        store.leave('imageFile')
        store.setValue('imageFile', next)
        await server.answer([])
        expect(store.value('imageFile')).toBe(next)
        await jest.advanceTimersByTimeAsync(1000)
        expect(server.sent.at(-1)).toEqual({ name: 'Gull', imageFile: next })
    })

    test('values the schema refuses are not sent, and the save has failed', async () => {
        const server = answeredByHand()
        const tooLong = (values: FormValues) => (
            values.markdown === 'for lang' ? [{ path: ['markdown'], message: 'For lang' }] : []
        )
        const store = createFormStore(tooLong, {}, { delayMs: 1000, save: server.save })
        store.mount('markdown', '')

        store.setValue('markdown', 'for lang')
        await jest.advanceTimersByTimeAsync(1000)

        expect(server.sent).toEqual([])
        expect(store.saveStatus()).toBe('failed')
        expect(store.errors('markdown').map(issue => issue.message)).toEqual(['For lang'])
    })

    test('its parts are handed the state of its save and submit, errors, refusals, disabled, colour and whether it '
        + 'renders a form, no value', () => {
        const store = createFormStore(nothingRefused, { markdown: 'hemmelig' })
        store.mount('markdown', '')

        const handed = submitterStateOf(store, { disabled: false, submitColor: 'primary', rendersForm: true })

        expect(Object.keys(handed).sort())
            .toEqual([
                'disabled',
                'generalErrors',
                'refusals',
                'rendersForm',
                'saveStatus',
                'submitColor',
                'submitState',
                'subscribe',
                'takesSubmit',
            ])
        expect(handed.saveStatus()).toBe('untouched')
    })
})

describe('a form that reverts to its defaults on an error', () => {
    beforeEach(() => {
        jest.useFakeTimers()
    })
    afterEach(() => {
        jest.useRealTimers()
    })

    const stale = { message: 'Listen er endret siden den ble lastet inn.' }

    test('a refused submit, by the check or the server, puts back what it started from and shows why', () => {
        const store = createFormStore(
            requiresMarkdown,
            { markdown: 'Start' },
            undefined,
            undefined,
            { revertToDefaultsOnError: true },
        )
        store.mount('markdown', '')

        store.setValue('markdown', 'Endret')
        store.startSubmit()
        store.refuse([stale])
        expect(store.value('markdown')).toBe('Start')
        expect(store.unsaved()).toBe(false)
        expect(store.generalErrors()).toEqual([stale])

        store.setValue('markdown', undefined)
        expect(store.startSubmit()).toBeUndefined()
        expect(store.value('markdown')).toBe('Start')
        expect(store.errors('markdown').map(issue => issue.message)).toEqual(['Påkrevd'])
    })

    test('a refused save of a form that saves itself puts back what it last saved, or defaults given since', async () => {
        const server = answeredByHand()
        const autosave = { delayMs: 1000, save: server.save }
        const store = createFormStore(
            nothingRefused,
            { ids: [1, 2, 3] },
            autosave,
            undefined,
            { revertToDefaultsOnError: true },
        )
        store.mount('ids', [])

        store.setValue('ids', [2, 1, 3])
        store.leave('ids')
        await server.answer([])
        store.setValue('ids', [3, 2, 1])
        store.leave('ids')
        await server.answer([stale])
        expect(store.value('ids')).toEqual([2, 1, 3])
        expect(store.generalErrors()).toEqual([stale])
        expect(store.saveStatus()).toBe('failed')

        store.leave('ids')
        expect(server.sent).toHaveLength(2)

        store.setValue('ids', [1, 2, 3])
        store.leave('ids')
        await server.answer([])
        store.takeDefaults({ ids: [1, 3] })
        store.setValue('ids', [3, 1])
        store.leave('ids')
        await server.answer([stale])
        expect(store.value('ids')).toEqual([1, 3])
        expect(store.unsaved()).toBe(false)
    })

    test('without it a refused submit or save keeps what was typed', async () => {
        const submitted = createFormStore(nothingRefused, { markdown: 'Start' })
        submitted.mount('markdown', '')
        submitted.setValue('markdown', 'Endret')
        submitted.startSubmit()
        submitted.refuse([stale])
        expect(submitted.value('markdown')).toBe('Endret')

        const server = answeredByHand()
        const saved = createFormStore(nothingRefused, { markdown: 'Start' }, { delayMs: 1000, save: server.save })
        saved.mount('markdown', '')
        saved.setValue('markdown', 'Endret')
        saved.leave('markdown')
        await server.answer([stale])
        expect(saved.value('markdown')).toBe('Endret')
        expect(saved.generalErrors()).toEqual([stale])
    })

    test('what a button sends is sent again with what was refused, unless the form reverted', async () => {
        const sentAfterRefusal = async (revertToDefaultsOnError: boolean) => {
            const server = answeredByHand()
            const store = createFormStore(
                nothingRefused,
                { name: 'Start' },
                { delayMs: 1000, save: server.save },
                undefined,
                { revertToDefaultsOnError },
            )
            store.mount('name', '')
            store.saveWith({ toAll: true })
            await server.answer([stale])
            store.setValue('name', 'Endret')
            store.leave('name')
            return server.sent
        }
        const first = { name: 'Start', toAll: true }
        expect(await sentAfterRefusal(false)).toEqual([first, { name: 'Endret', toAll: true }])
        expect(await sentAfterRefusal(true)).toEqual([first, { name: 'Endret' }])
    })
})

describe('a form with a soft check', () => {
    const placeChecks = defineSoftCheck<{ location?: string, rooms?: { seats?: number }[] }>({
        location: true,
        rooms: true,
    }, (place, flag) => {
        if (!place.location) flag('missing', ['location'], 'Sett et sted')
        place.rooms?.forEach((room, index) => {
            if (!room.seats) flag('warning', ['rooms', index, 'seats'], 'Ingen plasser')
        })
    })
    const storeOf = (defaults: FormValues) => createFormStore(nothingRefused, defaults, undefined, {
        keys: placeChecks.reads,
        issues: values => softIssuesOf(placeChecks, values),
        settle: sent => sent,
    })
    const leftBySave = (values: FormValues, startedFrom: FormValues) => (
        values.account === null ? { ...values, account: startedFrom.account } : values
    )
    const noAccount = { path: ['account'], message: 'Velg en konto', level: 'missing' as const }
    const accountStoreOf = (defaults: FormValues, revertToDefaultsOnError = false) => createFormStore(
        nothingRefused,
        defaults,
        undefined,
        {
            keys: ['account'],
            issues: (values, startedFrom) => (leftBySave(values, startedFrom).account ? [] : [noAccount]),
            settle: leftBySave,
        },
        { revertToDefaultsOnError },
    )
    const shown = (store: ReturnType<typeof storeOf>, path: string) => store.softIssues(path).map(issue => (
        [issue.level, issue.message]
    ))

    test('shows what it finds at the field of its path as the values change, and never stops a submit', () => {
        const store = storeOf({ name: 'Fest', rooms: [{ seats: 0 }] })
        store.mount('name', '')
        store.mount('location', '')
        store.mount('rooms.0.seats', undefined)

        expect(shown(store, 'location')).toEqual([['missing', 'Sett et sted']])
        expect(shown(store, 'rooms.0.seats')).toEqual([['warning', 'Ingen plasser']])
        expect(store.startSubmit()).toEqual({ name: 'Fest', location: '', rooms: [{ seats: 0 }] })

        store.setValue('location', 'Lophtet')
        expect(shown(store, 'location')).toEqual([])
        expect(store.errors('location')).toEqual([])
    })

    test('reads every value it holds, and shows a finding at a field above its path, or nowhere without one', () => {
        const store = storeOf({ rooms: [{ seats: 0 }] })
        store.mount('location', '')
        expect(shown(store, 'location')).toEqual([['missing', 'Sett et sted']])
        expect(store.softIssues('rooms.0.seats')).toEqual([])

        const unmount = store.mount('rooms', [])
        expect(shown(store, 'rooms')).toEqual([['warning', 'Ingen plasser']])
        unmount()
        expect(store.softIssues('rooms')).toEqual([])
    })

    test('is checked again with what the form started from when that changes', () => {
        const missingPlace = { path: ['location'], message: 'Sett et sted', level: 'missing' as const }
        const startedFrom = jest.fn((values: FormValues, from: FormValues) => (
            values.location === '' && !from.location ? [missingPlace] : []
        ))
        const store = createFormStore(nothingRefused, { location: '' }, undefined, {
            keys: ['location'],
            issues: startedFrom,
            settle: sent => sent,
        })
        store.mount('location', '')
        expect(store.softIssues('location').map(issue => issue.message)).toEqual(['Sett et sted'])

        store.takeDefaults({ location: 'Lophtet' })
        store.setValue('location', '')
        expect(startedFrom).toHaveBeenLastCalledWith({ location: '' }, { location: 'Lophtet' })
        expect(store.softIssues('location')).toEqual([])
    })

    test('after a save, takes a value the save reads as no change as what the form started from there', () => {
        const store = accountStoreOf({ account: 12 })
        store.mount('account', null)
        store.setValue('account', null)
        expect(store.softIssues('account')).toEqual([])

        store.startSubmit()
        store.succeed()
        expect(store.softIssues('account')).toEqual([])
        expect(store.unsaved()).toBe(false)
    })

    test('keeps what a save left as what the form started from when it reverts or discards to what it saved', () => {
        const store = accountStoreOf({ account: 12, name: '' }, true)
        store.mount('account', null)
        store.mount('name', '')
        store.setValue('account', null)
        store.startSubmit()
        store.succeed()
        store.clearSuccess()

        store.setValue('name', 'Fest')
        store.refuse([{ message: 'Nei' }])
        expect(store.softIssues('account')).toEqual([])

        store.setValue('name', 'Fest')
        store.discard()
        expect(store.softIssues('account')).toEqual([])
    })

    test('takes defaults given while something is unsaved as what the form started from', () => {
        const store = accountStoreOf({ account: null, name: '' })
        store.mount('account', null)
        store.mount('name', '')
        expect(store.softIssues('account').map(issue => issue.message)).toEqual(['Velg en konto'])

        store.setValue('name', 'Fest')
        store.takeDefaults({ account: 12, name: '' })
        expect(store.softIssues('account')).toEqual([])
    })

    test('takes the empty value a field mounts with as what the form started from there', () => {
        const checked: FormValues[][] = []
        const store = createFormStore(nothingRefused, {}, undefined, {
            keys: ['location'],
            issues: (values, startedFrom) => {
                checked.push([values, startedFrom])
                return []
            },
            settle: sent => sent,
        })
        store.mount('location', '')
        expect(checked.at(-1)).toEqual([{ location: '' }, { location: '' }])
    })

    test('checks a field it reads that a reader sets by what the reader makes, and makes no other reader', () => {
        const store = storeOf({ location: '' })
        store.mount('location', '')
        store.mount('name', '')
        expect(shown(store, 'location')).toEqual([['missing', 'Sett et sted']])

        store.setReader('location', () => 'Lophtet')
        expect(shown(store, 'location')).toEqual([])
        const unread = jest.fn(() => 'Sommerfest')
        store.setReader('name', unread)
        store.setValue('location', 'Kjellern')
        expect(unread).not.toHaveBeenCalled()

        const started = storeOf({})
        started.mount('location', '')
        started.startFromReader('location', () => 'Lophtet')
        expect(shown(started, 'location')).toEqual([])
    })

    test('makes a reader at a name it reads once, and not again for a change of another field', () => {
        const store = storeOf({ location: '' })
        store.mount('location', '')
        store.mount('name', '')
        const read = jest.fn(() => 'Lophtet')
        store.setReader('location', read)

        store.setValue('name', 'Fest')
        store.setValue('name', 'Sommerfest')
        expect(read).toHaveBeenCalledTimes(1)
        expect(shown(store, 'location')).toEqual([])
    })

    test('makes a reader set again anew, also when it is the same function', () => {
        let typed = 'Lophtet'
        const read = () => typed
        const store = storeOf({ location: '' })
        store.mount('location', '')
        store.setReader('location', read)
        expect(shown(store, 'location')).toEqual([])

        typed = ''
        store.setReader('location', read)
        expect(shown(store, 'location')).toEqual([['missing', 'Sett et sted']])

        typed = 'Kjellern'
        store.startFromReader('location', read)
        expect(shown(store, 'location')).toEqual([])
    })

    test('speaks for the fields whose names it reads, and gives its findings in the order it found them', () => {
        const store = storeOf({ rooms: [{}, {}] })
        store.mount('rooms.1.seats', undefined)
        store.mount('rooms.0.seats', undefined)

        expect(store.softChecks('rooms.1.seats')).toBe(true)
        expect(store.softChecks('name')).toBe(false)
        expect([...store.softIssues('rooms.1.seats'), ...store.softIssues('rooms.0.seats')]
            .sort((one, other) => one.order - other.order)
            .map(issue => issue.path.join('.'))).toEqual(['rooms.0.seats', 'rooms.1.seats'])
    })
})

/** A save whose answers are given by the test, in the order the saves were sent. */
function answeredByHand() {
    const sent: FormValues[] = []
    const waiting: ((issues: ErrorMessage[]) => void)[] = []
    return {
        sent,
        save: (values: FormValues) => {
            sent.push(values)
            return new Promise<ErrorMessage[]>(resolve => waiting.push(resolve))
        },
        answer: async (issues: ErrorMessage[]) => {
            waiting.shift()?.(issues)
            await jest.advanceTimersByTimeAsync(0)
        },
    }
}

/** A form of this quote whose submit has succeeded, with what is done while it was under way. */
function savedAs(quote: string, meanwhile: (store: FormStore) => void) {
    const store = createFormStore(nothingRefused, { quote })
    store.mount('quote', '')
    store.startSubmit()
    meanwhile(store)
    store.succeed()
    return store
}

/** Whether a button may be pressed as one who listens to the form knows it. */
function lastToldOf(store: FormStore) {
    const told = { takesSubmit: store.takesSubmit() }
    store.subscribeToForm(() => {
        told.takesSubmit = store.takesSubmit()
    })
    return told
}
