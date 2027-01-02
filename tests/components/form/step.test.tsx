import { Session } from '@/auth/session/Session'
import { createFormStore } from '@/components/Form/formStore'
import { createActionError } from '@/services/actionError'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FormStore, FormValues } from '@/components/Form/formStore'
import type { Awaitable } from '@/lib/awaitable'
import type { ActionReturn } from '@/services/actionTypes'

const mockSignedOut = { loading: false, session: Session.empty() }

// The session and the router are read from providers a page has, so a form here is given them by mocks. What
// renders a form is imported after them, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
const loading = Promise.all([
    import('./resultFixtures'),
    import('@/components/Form/steps'),
    import('@/components/Form/Form'),
    import('@/components/Form/sending'),
])
let fixtures: Awaited<typeof loading>[0]
let throughSteps: Awaited<typeof loading>[1]['saveThroughSteps']
let Form: Awaited<typeof loading>[2]['Form']
let takenBySchema: Awaited<typeof loading>[3]['takenBySchema']

beforeAll(async () => {
    const [loadedFixtures, loadedSteps, loadedForm, loadedSending] = await loading
    fixtures = loadedFixtures
    throughSteps = loadedSteps.saveThroughSteps
    Form = loadedForm.Form
    takenBySchema = loadedSending.takenBySchema
})

type Key = { key: string }
type Sent = { name: string }
type StepFunctions = {
    beforeSave?: (values: Sent) => Awaitable<string | void>,
    afterSave?: (result: Key, values: Sent) => Awaitable<string | void>,
    runsWhenGone?: boolean,
}

describe('a save through the steps of a form', () => {
    test('checks the values, runs before the save, sends, runs after the save and only then succeeds', async () => {
        const happened: string[] = []
        const store = typedStore(() => {
            happened.push('check')
            return []
        })
        store.subscribeToForm(() => {
            if (store.submitState() === 'succeeded') happened.push('success')
        })
        const steps = stepsOf({
            beforeSave: values => {
                happened.push(`before ${values.name}`)
            },
            afterSave: (result, values) => {
                happened.push(`after ${result.key} ${values.name}`)
            },
        })

        const saved = await saveThroughSteps(store, steps, values => {
            happened.push('action')
            return given({ key: `lagret ${values.name}` })
        })

        expect(happened).toEqual(['check', 'before skrevet', 'action', 'after lagret skrevet skrevet', 'success'])
        expect(saved).toEqual({ values: { name: 'skrevet' }, result: { key: 'lagret skrevet' } })
    })

    test('sends nothing when a step refuses before the save, and shows its message as the form\'s error', async () => {
        const store = typedStore()
        const send = jest.fn(() => given({ key: 'aldri' }))

        const saved = await saveThroughSteps(store, stepsOf({ beforeSave: () => 'Kortet ble avvist' }), send)

        expect(saved).toBeUndefined()
        expect(send).not.toHaveBeenCalled()
        expect(store.generalErrors()).toEqual([{ message: 'Kortet ble avvist' }])
        expect(store.submitState()).toBe('idle')
    })

    test('a step that refuses after the save leaves the form unsaved as typed, with its message', async () => {
        const store = typedStore()
        const send = jest.fn(() => given({ key: 'lagret' }))
        const refusing = stepsOf({ afterSave: () => 'Betalingen ble ikke bekreftet' })

        const saved = await saveThroughSteps(store, refusing, send)

        // The form keeps the result, refreshes, closes and navigates only with what a save gives.
        expect(saved).toBeUndefined()
        expect(send).toHaveBeenCalledTimes(1)
        expect(store.generalErrors()).toEqual([{ message: 'Betalingen ble ikke bekreftet' }])
        expect(store.submitState()).toBe('idle')
        expect(store.unsaved()).toBe(true)
        expect(store.value('name')).toBe('skrevet')
    })

    test('a step that throws refuses as an action that throws does', async () => {
        const store = typedStore()

        const saved = await saveThroughSteps(store, stepsOf({
            afterSave: () => Promise.reject(new Error('nettverket')),
        }), () => given({ key: 'lagret' }))

        expect(saved).toBeUndefined()
        expect(store.generalErrors()).toEqual([{ message: 'En ukjent feil har oppstått' }])
    })

    test('is under way until the step after the save is done, and a second submit meanwhile sends nothing', async () => {
        const store = typedStore()
        const send = jest.fn(() => given({ key: 'lagret' }))
        let finishStep: (refusal: undefined) => void = () => undefined
        const stepRunning = new Promise<undefined>(resolve => {
            finishStep = resolve
        })
        let stepStarted: () => void = () => undefined
        const started = new Promise<void>(resolve => {
            stepStarted = resolve
        })
        const givenAfter: string[] = []

        const first = saveThroughSteps(store, stepsOf({
            afterSave: (result, values) => {
                stepStarted()
                return stepRunning.then(() => {
                    givenAfter.push(values.name)
                })
            },
        }), send)
        await started

        expect(store.submitState()).toBe('pending')
        expect(await saveThroughSteps(store, stepsOf(), send)).toBeUndefined()
        expect(send).toHaveBeenCalledTimes(1)

        store.setValue('name', 'skrevet under lagringen')
        finishStep(undefined)
        expect(await first).toEqual({ values: { name: 'skrevet' }, result: { key: 'lagret' } })
        expect(givenAfter).toEqual(['skrevet'])
        expect(store.submitState()).toBe('succeeded')
    })

    test('runs several steps in the order they were mounted, and a refusal stops the rest', async () => {
        const ran: string[] = []
        const step = (name: string, refusal?: string): StepFunctions => ({
            beforeSave: () => {
                ran.push(name)
                return refusal
            },
        })

        await saveThroughSteps(typedStore(), stepsOf(step('first'), step('second')), () => given({ key: '' }))
        await saveThroughSteps(typedStore(), stepsOf(step('refusing', 'Nei'), step('never')), () => given({ key: '' }))

        expect(ran).toEqual(['first', 'second', 'refusing'])
    })

    test('does not run a step taken away while an earlier one ran', async () => {
        const ran: string[] = []
        const later = {
            current: {
                beforeSave: () => {
                    ran.push('later')
                },
            },
        }
        const steps = stepsOf({
            beforeSave: () => {
                steps.delete(later)
            },
        })
        steps.add(later)

        await saveThroughSteps(typedStore(), steps, () => given({ key: '' }))

        expect(ran).toEqual([])
    })

    test('runs all of a step taken away that runs when gone, and a refusal of it still sends nothing', async () => {
        const send = jest.fn(() => given({ key: 'lagret' }))
        const ran: string[] = []
        const goneBeforeItRuns = (refusal?: string) => {
            const gone = {
                current: {
                    runsWhenGone: true,
                    beforeSave: () => {
                        ran.push('before')
                        return refusal
                    },
                    afterSave: () => {
                        ran.push('after')
                    },
                },
            }
            const steps = stepsOf({
                beforeSave: () => {
                    steps.delete(gone)
                },
            })
            steps.add(gone)
            return steps
        }

        await saveThroughSteps(typedStore(), goneBeforeItRuns(), send)
        expect(ran).toEqual(['before', 'after'])

        await saveThroughSteps(typedStore(), goneBeforeItRuns('Nei'), send)
        expect(ran).toEqual(['before', 'after', 'before'])
        expect(send).toHaveBeenCalledTimes(1)
    })

    test('a step mounted while a submit is under way runs from the next submit, and not half of this one', async () => {
        const store = typedStore()
        const ran: string[] = []
        const late = {
            current: {
                beforeSave: () => {
                    ran.push('late before')
                },
                afterSave: () => {
                    ran.push('late after')
                },
            },
        }
        const steps = stepsOf({
            beforeSave: () => {
                steps.add(late)
            },
        })

        await saveThroughSteps(store, steps, () => given({ key: '' }))
        expect(ran).toEqual([])
        store.clearSuccess()
        await saveThroughSteps(store, steps, () => given({ key: '' }))
        expect(ran).toEqual(['late before', 'late after'])
    })

    test('with revertToDefaultsOnError a refusal after the save puts nothing back, and one before does', async () => {
        const send = () => given({ key: '' })
        const refusedAfter = revertingStore()
        await saveThroughSteps(refusedAfter, stepsOf({ afterSave: () => 'Betalingen ble ikke bekreftet' }), send)
        expect(refusedAfter.value('name')).toBe('skrevet')

        const refusedBefore = revertingStore()
        await saveThroughSteps(refusedBefore, stepsOf({ beforeSave: () => 'Kortet ble avvist' }), send)
        expect(refusedBefore.value('name')).toBe('standard')
    })

    test('does not send a refused form, nor run its steps', async () => {
        const store = typedStore(() => [{ path: ['name'], message: 'Påkrevd' }])
        const before = jest.fn(() => undefined)
        const send = jest.fn(() => given({ key: '' }))

        expect(await saveThroughSteps(store, stepsOf({ beforeSave: before }), send)).toBeUndefined()
        expect(before).not.toHaveBeenCalled()
        expect(send).not.toHaveBeenCalled()
    })

    test('a refusal by the server runs no step after the save', async () => {
        const after = jest.fn(() => undefined)

        const refusedByServer = () => Promise.resolve(createActionError('BAD PARAMETERS'))

        await saveThroughSteps(typedStore(), stepsOf({ afterSave: after }), refusedByServer)

        expect(after).not.toHaveBeenCalled()
    })

    test('a refusal by the server is said in its own words, each at the field it names', async () => {
        const store = typedStore()
        const issues = [{ message: 'Navnet er tatt', path: ['name'] }, { message: 'Listen er full' }]

        await saveThroughSteps(store, stepsOf(), () => Promise.resolve(createActionError('BAD DATA', issues)))

        expect(store.errors('name')).toEqual([issues[0]])
        expect(store.generalErrors()).toEqual([issues[1]])
    })

    test('a refusal by the server without a message is said as its error code is', async () => {
        for (const refused of [createActionError('BAD PARAMETERS'), createActionError('BAD PARAMETERS', [])]) {
            const store = typedStore()

            await saveThroughSteps(store, stepsOf(), () => Promise.resolve(refused))

            expect(store.generalErrors()).toEqual([{ message: 'Feil i parametrene' }])
        }
    })
})

describe('a step', () => {
    test('throws outside its form, as a field does, where only a member handed out of its body can stand', () => {
        const { RenameSubmitter, handedOut } = fixtures
        if (!handedOut.members) throw new Error('The create form\'s body has not run.')
        const { Step } = handedOut.members
        expect(() => renderToStaticMarkup(<Step />)).toThrow('A step is not inside the submitter')
        expect(() => renderToStaticMarkup(<Form.Form submitter={RenameSubmitter} props={{ inside: <Step /> }} />))
            .toThrow('A step is inside another submitter')
    })
})

/** Starts a submit, and saves what it started with, as a press does. */
async function saveThroughSteps(
    store: FormStore,
    steps: ReturnType<typeof stepsOf>,
    send: (values: Sent) => Promise<ActionReturn<Key>>,
) {
    const submitted = store.startSubmit()
    return submitted && throughSteps(store, takenBySchema<Sent>(submitted), steps, send)
}

function typedStore(check: (values: FormValues) => { path?: string[], message: string }[] = () => []) {
    const store = createFormStore(check)
    store.mount('name', '')
    store.setValue('name', 'skrevet')
    return store
}

function revertingStore() {
    const store = createFormStore(() => [], { name: 'standard' }, undefined, undefined, { revertToDefaultsOnError: true })
    store.mount('name', '')
    store.setValue('name', 'skrevet')
    return store
}

function stepsOf(...steps: StepFunctions[]) {
    return new Set(steps.map(step => ({ current: step })))
}

function given(result: Key): Promise<ActionReturn<Key>> {
    return Promise.resolve({ success: true, data: result })
}
