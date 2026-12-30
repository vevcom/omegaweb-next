import { listeningTo, reaching } from './listeningToStore'
import { createFormStore } from '@/components/Form/formStore'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { Reaches } from './listeningToStore'
import type { FormStore, FormValues } from '@/components/Form/formStore'
import type { SaveStatus } from '@/components/UI/SaveStatusIcon'
import type { ErrorMessage } from '@/services/error'

const delayMs = 1000
const refusal = { path: ['markdown'], message: 'Avsnittet blir for stort.' }

beforeEach(() => {
    jest.useFakeTimers()
})

afterEach(() => {
    jest.useRealTimers()
})

type Form = ReturnType<typeof savingForm>

/** Where a form that saves itself may stand. What it held first is `old`, and what was typed during a save is `new`. */
const standing = {
    untouched: () => undefined,
    saved: async ({ store, server }) => {
        typeAndLeave(store, 'old')
        await server.answer([])
    },
    unsaved: ({ store }) => type(store, 'old'),
    failed: async ({ store, server }) => {
        typeAndLeave(store, 'old')
        await server.answer([refusal])
    },
    'a save under way': ({ store }) => typeAndLeave(store, 'old'),
    'a save under way, changed since': ({ store }) => {
        typeAndLeave(store, 'old')
        type(store, 'new')
    },
    'a save under way, newer values waiting': ({ store }) => {
        typeAndLeave(store, 'old')
        typeAndLeave(store, 'new')
    },
} satisfies Record<string, (form: Form) => void | Promise<void>>

const events = {
    // Later than the change before it, whose timer it starts anew.
    'a change': async ({ store }) => {
        await jest.advanceTimersByTimeAsync(delayMs / 2)
        type(store, 'newest')
    },
    'a leave': ({ store }) => store.leave('markdown'),
    'the timer': () => jest.advanceTimersByTimeAsync(delayMs),
    // React cleans up the submitter before the fields inside it.
    'being taken away': ({ store, unmountField }) => {
        void store.saveUnsaved()
        unmountField()
    },
    'the answer saved': ({ server }) => server.answer([]),
    'the answer refused': ({ server }) => server.answer([refusal]),
} satisfies Record<string, (form: Form) => void | Promise<void>>

type After = {
    status: SaveStatus,
    /** What is sent at once. */
    sends?: string,
    /** What is sent as soon as the save then under way is answered. */
    waits?: string,
    /** What is sent once the timer has run, with every save answered. */
    timed?: string,
    /** Whether the refusal shows. */
    refused?: boolean,
}

const nothing = (status: SaveStatus): Record<'a leave' | 'the timer' | 'being taken away', After> => ({
    'a leave': { status },
    'the timer': { status },
    'being taken away': { status },
})

const table: Record<keyof typeof standing, Partial<Record<keyof typeof events, After>>> = {
    untouched: {
        'a change': { status: 'unsaved', timed: 'newest' },
        ...nothing('untouched'),
    },
    saved: {
        'a change': { status: 'unsaved', timed: 'newest' },
        ...nothing('saved'),
    },
    unsaved: {
        'a change': { status: 'unsaved', timed: 'newest' },
        'a leave': { status: 'saving', sends: 'old' },
        'the timer': { status: 'saving', sends: 'old' },
        'being taken away': { status: 'saving', sends: 'old' },
    },
    failed: {
        'a change': { status: 'unsaved', timed: 'newest' },
        'a leave': { status: 'saving', sends: 'old' },
        'the timer': { status: 'failed', refused: true },
        'being taken away': { status: 'saving', sends: 'old' },
    },
    'a save under way': {
        'a change': { status: 'unsaved', timed: 'newest' },
        ...nothing('saving'),
        'the answer saved': { status: 'saved' },
        'the answer refused': { status: 'failed', refused: true },
    },
    'a save under way, changed since': {
        'a change': { status: 'unsaved', timed: 'newest' },
        'a leave': { status: 'unsaved', waits: 'new' },
        'the timer': { status: 'unsaved', waits: 'new' },
        'being taken away': { status: 'unsaved', waits: 'new' },
        'the answer saved': { status: 'unsaved', timed: 'new' },
        'the answer refused': { status: 'unsaved', timed: 'new' },
    },
    'a save under way, newer values waiting': {
        'a change': { status: 'unsaved', timed: 'newest' },
        'a leave': { status: 'unsaved', waits: 'new' },
        'the timer': { status: 'unsaved', waits: 'new' },
        'being taken away': { status: 'unsaved', waits: 'new' },
        'the answer saved': { status: 'saving', sends: 'new' },
        'the answer refused': { status: 'saving', sends: 'new' },
    },
}

describe.each(keysOf(standing))('a form that saves itself, %s', stands => {
    test.each(keysOf(events).filter(event => table[stands][event]))('and then %s', async event => {
        const form = savingForm()
        await standing[stands](form)
        form.server.newlySent()

        await events[event](form)
        const status = form.store.saveStatus()
        const heardStatus = form.heard.status
        const refused = form.store.errors('markdown').length > 0
        const sends = form.server.newlySent()
        await form.server.answer([])
        const waits = form.server.newlySent()
        await form.server.answer([])
        await jest.advanceTimersByTimeAsync(delayMs - 1)
        const early = form.server.newlySent()
        await jest.advanceTimersByTimeAsync(1)
        const timed = form.server.newlySent()

        expect({ status, heardStatus, refused, sends, waits, early, timed }).toEqual(told(table[stands][event]))
    })
})

test('newer values that waited for a save and that the check refuses are not sent, and the save has failed', async () => {
    const { store, server } = savingForm(({ markdown }) => (markdown === 'new' ? [refusal] : []))
    typeAndLeave(store, 'old')
    typeAndLeave(store, 'new')
    server.newlySent()

    await server.answer([])
    expect(server.newlySent()).toEqual([])
    expect(store.saveStatus()).toBe('failed')
    expect(store.errors('markdown')).toEqual([refusal])
})

type Telling = Reaches<'markdown'> & { happens: string, after?: (form: Form) => void, act: (form: Form) => unknown }

const tellings: Telling[] = [
    { happens: 'its first change', act: ({ store }) => type(store, 'old'), told: ['markdown', 'form', 'changes'] },
    {
        happens: 'a change of what is unsaved already',
        after: ({ store }) => type(store, 'old'),
        act: ({ store }) => type(store, 'new'),
        told: ['markdown', 'changes'],
    },
    {
        happens: 'a save sent',
        after: ({ store }) => type(store, 'old'),
        act: ({ store }) => store.saveUnsaved(),
        told: ['form'],
    },
    {
        happens: 'a save answered',
        after: ({ store }) => typeAndLeave(store, 'old'),
        act: ({ server }) => server.answer([]),
        told: ['form'],
    },
    {
        happens: 'a save refused at a field',
        after: ({ store }) => typeAndLeave(store, 'old'),
        act: ({ server }) => server.answer([refusal]),
        told: ['markdown', 'form'],
    },
    {
        happens: 'a save answered that newer values wait for',
        after: ({ store }) => {
            typeAndLeave(store, 'old')
            typeAndLeave(store, 'new')
        },
        act: ({ server }) => server.answer([]),
        told: ['form'],
    },
    {
        happens: 'a file saved, which it then holds no more',
        after: ({ store }) => {
            store.setValue('markdown', new File(['bilde'], 'flair.png'))
            store.leave('markdown')
        },
        act: ({ server }) => server.answer([]),
        told: ['markdown', 'form'],
    },
]

describe('who is told by a form that saves itself', () => {
    test.each(tellings)('$happens', async ({ after, act, told: reached, atMost }) => {
        const form = savingForm()
        after?.(form)
        const heard = listeningTo(form.store, ['markdown'])

        void act(form)
        await jest.advanceTimersByTimeAsync(0)

        expect(heard(atMost)).toEqual(reaching({ told: reached }))
    })
})

/** `heard` is what one who listens to the form last read of its save. */
function savingForm(check: (values: FormValues) => ErrorMessage[] = () => []) {
    const server = answeredByHand()
    const store = createFormStore(check, {}, { delayMs, save: server.save })
    const unmountField = store.mount('markdown', undefined)
    const heard = { status: store.saveStatus() }
    store.subscribeToForm(() => {
        heard.status = store.saveStatus()
    })
    return { store, server, unmountField, heard }
}

function type(store: FormStore, text: string) {
    store.setValue('markdown', text)
}

function typeAndLeave(store: FormStore, text: string) {
    type(store, text)
    store.leave('markdown')
}

/** A cell of the table with what it leaves out: nothing sent, and no refusal shown. */
function told({ status, sends, waits, timed, refused = false }: After = { status: 'untouched' }) {
    const list = (sent?: string) => (sent === undefined ? [] : [sent])
    return {
        status,
        heardStatus: status,
        refused,
        sends: list(sends),
        waits: list(waits),
        early: [],
        timed: list(timed),
    }
}

/** A save whose answers are given by the test, in the order the saves were sent. */
function answeredByHand() {
    const sent: unknown[] = []
    const waiting: ((issues: ErrorMessage[]) => void)[] = []
    return {
        save: ({ markdown }: FormValues) => {
            sent.push(markdown)
            return new Promise<ErrorMessage[]>(resolve => waiting.push(resolve))
        },
        answer: async (issues: ErrorMessage[]) => {
            waiting.shift()?.(issues)
            await jest.advanceTimersByTimeAsync(0)
        },
        /** What was sent since it was last asked. */
        newlySent: () => sent.splice(0),
    }
}

function keysOf<Key extends string>(record: Record<Key, unknown>): Key[] {
    const isKey = (key: string): key is Key => key in record
    return Object.keys(record).filter(isKey)
}
