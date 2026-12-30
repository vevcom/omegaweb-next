import { listeningTo, reaching } from './listeningToStore'
import { createFormStore } from '@/components/Form/formStore'
import { describe, expect, jest, test } from '@jest/globals'
import type { Reaches } from './listeningToStore'
import type { FormStore, FormValues, SoftChecking } from '@/components/Form/formStore'
import type { ErrorMessage } from '@/services/error'

const paths = ['quote', 'author', 'place', 'rows', 'rows.0.name', 'rows.1.name'] as const

type Telling = Reaches<typeof paths[number]> & {
    action: string,
    /** What has happened to the form before anyone listens. */
    after?: (store: FormStore) => void,
    act: (store: FormStore) => void,
}

const start = () => ({ quote: 'Start', author: 'Sokrates', rows: [{ name: 'a' }, { name: 'b' }] })
const taken = { path: ['quote'], message: 'Sitatet er tatt' }
const closed = { message: 'Listen er stengt' }
const everyone = [...paths, 'form' as const, 'changes' as const]

const type = (store: FormStore) => store.setValue('quote', 'Det ordner seg')
const submit = (store: FormStore) => void store.startSubmit()
const submitTyped = (store: FormStore) => {
    type(store)
    submit(store)
}
const saveTyped = (store: FormStore) => {
    submitTyped(store)
    store.succeed()
}
const typeDuringSave = (store: FormStore) => {
    submitTyped(store)
    store.setValue('author', 'Platon')
    store.succeed()
}

const values: Telling[] = [
    { action: 'a value set', act: type, told: ['quote', 'changes'] },
    { action: 'a value set to what it was', act: store => store.setValue('quote', 'Start'), told: ['quote', 'changes'] },
    {
        action: 'a value set in a row',
        act: store => store.setValue('rows.1.name', 'c'),
        told: ['rows', 'rows.1.name', 'changes'],
    },
    {
        action: 'a list set whole',
        act: store => store.setValue('rows', []),
        told: ['rows', 'rows.0.name', 'rows.1.name', 'changes'],
    },
    { action: 'a reader set', act: store => store.setReader('quote', () => 'Lest'), told: ['changes'] },
    { action: 'a reader started from', act: store => store.startFromReader('quote', () => 'Lest'), told: [] },
    { action: 'a value shown with nothing unsaved', act: store => store.setShown('quote', 'Vist'), told: ['quote'] },
    {
        action: 'a value shown after a change',
        after: type,
        act: store => store.setShown('author', 'Vist'),
        told: ['author', 'changes'],
    },
    {
        action: 'a value set elsewhere after a refusal at a field',
        after: refusedAtQuote,
        act: store => store.setValue('author', 'Platon'),
        told: ['quote', 'author', 'changes'],
    },
    {
        action: 'a value set after a refusal of no field',
        after: refusedAtNoField,
        act: type,
        told: ['quote', 'form', 'changes'],
    },
    { action: 'a value set while a submit is under way', after: submitTyped, act: type, told: ['quote', 'changes'] },
    { action: 'a value set as a success shows', after: saveTyped, act: type, told: ['quote', 'form', 'changes'] },
]

const rows: Telling[] = [
    {
        action: 'a row added',
        act: store => store.addRow('rows', { name: 'c' }),
        told: ['rows', 'rows.0.name', 'rows.1.name', 'changes'],
    },
    {
        action: 'a row taken out',
        act: store => store.removeRow('rows', 0),
        told: ['rows', 'rows.0.name', 'rows.1.name', 'changes'],
    },
    {
        action: 'rows moved',
        act: store => store.moveRows('rows', [...store.keys('rows')].reverse()),
        told: ['rows', 'rows.0.name', 'rows.1.name', 'changes'],
    },
    { action: 'the keys of a list asked for', act: store => void store.keys('rows'), told: [] },
    { action: 'rows named', act: store => void store.nameRows('rows', 'name'), told: [] },
]

const fields: Telling[] = [
    { action: 'a field mounted that holds a value', act: store => void store.mount('quote', ''), told: [] },
    {
        action: 'a field mounted that is given its empty value',
        act: store => void store.mount('place', ''),
        told: ['place'],
    },
    {
        action: 'a field mounted that is given its empty value, in a row',
        act: store => void store.mount('rows.1.note', ''),
        told: ['rows'],
    },
    { action: 'a field taken away', act: store => store.mount('quote', '')(), told: [] },
    { action: 'an untouched field left', act: store => store.leave('quote'), told: [] },
    {
        action: 'a field left that the check refuses',
        after: store => store.setValue('quote', ''),
        act: store => store.leave('quote'),
        told: ['quote'],
    },
    { action: 'a press of a button', act: store => store.pressSubmit(), told: [] },
    {
        action: 'the release of a press a refused field was left by',
        after: store => {
            store.setValue('quote', '')
            store.pressSubmit()
            store.leave('quote')
        },
        act: store => store.releaseSubmit(),
        told: ['quote'],
    },
]

const submits: Telling[] = [
    {
        action: 'a submit said to be from a button',
        act: store => store.submitFrom('publish', { quote: 'Fra knappen' }),
        told: ['quote', 'form', 'changes'],
    },
    {
        action: 'a submit said to be from a button while one is under way',
        after: submit,
        act: store => store.submitFrom('publish', { quote: 'Fra knappen' }),
        told: [],
    },
    { action: 'a submit started', act: submit, told: ['form'] },
    { action: 'a submit started a second time', after: submit, act: submit, told: [] },
    { action: 'a submit started that the check refuses', after: emptied, act: submit, told: ['quote', 'form'] },
    {
        action: 'a submit refused at a field',
        after: submit,
        act: store => store.refuse([taken]),
        told: ['quote', 'form'],
        atMost: { form: 2 },
    },
    {
        action: 'a submit refused at no field',
        after: submit,
        act: store => store.refuse([closed]),
        told: ['form'],
        atMost: { form: 3 },
    },
    {
        action: 'a saved submit refused at a field',
        after: submit,
        act: store => store.refuseSaved([taken]),
        told: ['quote', 'form'],
        atMost: { form: 2 },
    },
    { action: 'a submit that succeeds', after: submitTyped, act: store => store.succeed(), told: ['form', 'changes'] },
    { action: 'the end of a success', after: saveTyped, act: store => store.clearSuccess(), told: ['form'] },
    { action: 'the end of a success that shows no more', act: store => store.clearSuccess(), told: [] },
    { action: 'the parts sent', after: submit, act: store => store.setPartsSent({ sent: 1, of: 2 }), told: ['form'] },
    {
        action: 'a part of a list taken out as sent',
        after: submit,
        act: store => store.takeSent('rows', [store.value('rows.0')]),
        told: ['rows', 'rows.0.name', 'rows.1.name', 'changes'],
    },
]

const startsOver: Telling[] = [
    { action: 'a discard', after: type, act: store => store.discard(), told: everyone },
    { action: 'a discard of nothing', act: store => store.discard(), told: everyone },
    { action: 'the same defaults given again', act: store => store.takeDefaults(start()), told: [] },
    {
        action: 'the same defaults given again, which a reader set reads',
        after: store => store.setReader('quote', () => 'Start'),
        act: store => store.takeDefaults(start()),
        told: ['changes'],
    },
    {
        action: 'other defaults given with nothing unsaved',
        act: store => store.takeDefaults({ ...start(), author: 'Platon' }),
        told: everyone,
    },
    {
        action: 'other defaults given with something unsaved',
        after: type,
        act: store => store.takeDefaults({ ...start(), author: 'Platon' }),
        told: ['changes'],
    },
    {
        action: 'defaults given that hold what was typed during the save whose success shows',
        after: typeDuringSave,
        act: store => store.takeDefaults({ ...start(), quote: 'Det ordner seg', author: 'Platon' }),
        told: ['form', 'changes'],
    },
]

describe('who is told by the store of a form', () => {
    test.each([...values, ...rows, ...fields, ...submits, ...startsOver])('$action', ({ after, act, told, atMost }) => {
        const store = mounted(createFormStore(emptyQuoteRefused, start()))
        after?.(store)

        const heard = listeningTo(store, [...paths])
        act(store)

        expect(heard(atMost)).toEqual(reaching({ told }))
    })

    test('one who listens no more is told nothing', () => {
        const store = mounted(createFormStore(emptyQuoteRefused, start()))
        const listener = jest.fn()
        const stops = [
            store.subscribeToField('quote', listener),
            store.subscribeToForm(listener),
            store.subscribeToChanges(listener),
        ]
        stops.forEach(stop => stop())

        store.discard()
        expect(listener).not.toHaveBeenCalled()
    })
})

/** Says of the quote that it lacks an author, and that the form has too many rows. */
const authorAndFewRows: SoftChecking = {
    keys: ['author', 'rows'],
    issues: ({ author, rows: held }) => [
        ...(author === '' ? [{ path: ['quote'], message: 'Noen må siteres', level: 'missing' as const }] : []),
        ...(Array.isArray(held) && held.length > 2
            ? [{ path: ['quote'], message: 'Mange rader', level: 'warning' as const }]
            : []),
    ],
    settle: sent => sent,
}

const softTellings: Telling[] = [
    {
        action: 'a change that makes a finding',
        act: store => store.setValue('author', ''),
        told: ['quote', 'author', 'changes'],
    },
    {
        action: 'a change that leaves a finding as it is',
        after: store => store.setValue('author', ''),
        act: store => store.setValue('rows.1.name', 'c'),
        told: ['rows', 'rows.1.name', 'changes'],
    },
    {
        action: 'a reader set that makes a finding',
        act: store => store.setReader('author', () => ''),
        told: ['quote', 'changes'],
    },
    {
        action: 'a reader started from that makes a finding',
        act: store => store.startFromReader('author', () => ''),
        told: ['quote'],
    },
    { action: 'a value shown that makes a finding', act: store => store.setShown('author', ''), told: ['quote', 'author'] },
    {
        action: 'a part of a list taken out as sent, which would end a finding',
        after: store => {
            store.addRow('rows', { name: 'c' })
            store.startSubmit()
        },
        act: store => store.takeSent('rows', [store.value('rows.0')]),
        told: ['rows', 'rows.0.name', 'rows.1.name', 'changes'],
    },
]

describe('who is told by the store of a form with a soft check', () => {
    test.each(softTellings)('$action', ({ after, act, told, atMost }) => {
        const store = mounted(createFormStore(emptyQuoteRefused, start(), undefined, authorAndFewRows))
        after?.(store)

        const heard = listeningTo(store, [...paths])
        act(store)

        expect(heard(atMost)).toEqual(reaching({ told }))
    })

    test('the field a finding is shown at, as it is mounted', () => {
        const store = createFormStore(emptyQuoteRefused, { ...start(), author: '' }, undefined, authorAndFewRows)
        const heard = listeningTo(store, [...paths])
        const unmount = store.mount('quote', '')
        expect(heard()).toEqual(reaching({ told: ['quote'] }))

        const heardAfter = listeningTo(store, [...paths])
        unmount()
        expect(heardAfter()).toEqual(reaching({ told: ['quote'] }))
    })
})

function mounted(store: FormStore) {
    store.mount('quote', '')
    store.mount('author', '')
    store.mount('rows', [], 'own')
    store.mount('rows.0.name', '')
    store.mount('rows.1.name', '')
    return store
}

function emptyQuoteRefused(held: FormValues): ErrorMessage[] {
    return held.quote === '' ? [{ path: ['quote'], message: 'Tomt' }] : []
}

function emptied(store: FormStore) {
    store.setValue('quote', '')
}

function refusedAtQuote(store: FormStore) {
    store.startSubmit()
    store.refuse([taken])
}

function refusedAtNoField(store: FormStore) {
    store.startSubmit()
    store.refuse([closed])
}
