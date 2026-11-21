import { mountedInFakeDocument } from 'tests/fakeDocument'
import { eventSetupKinds } from '@/components/Event/EventSetupKinds'
import { makeField } from '@/components/Form/Field'
import { createFormStore } from '@/components/Form/formStore'
import { dateOfInputValue } from '@/lib/dates/dateInputValue'
import { afterEach, describe, expect, test } from '@jest/globals'
import { createContext } from 'react'
import type { FormStore } from '@/components/Form/formStore'

const OwnStoreContext = createContext<FormStore | null>(null)
const Field = makeField(OwnStoreContext, eventSetupKinds)

const eventStart = new Date('2027-01-20T15:15:00Z')
const later = new Date('2027-01-20T17:00:00Z')

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

afterEach(async () => {
    await page.unmount()
})

describe('the start of the first slot of a variant made slotted', () => {
    test('is the start of the event once the event is given a time, shown and held', async () => {
        const form = await shownWith(null)
        expect([form.shown(), form.held()]).toEqual([undefined, undefined])

        await form.suggest(eventStart)
        expect([form.shown(), form.held()]).toEqual([eventStart, eventStart])
    })

    test('is what the time comes to when it is typed, whose first digits make a time too', async () => {
        const form = await shownWith(null)
        await form.suggest(new Date('0002-01-20T15:15:00Z'))
        await form.suggest(null)
        await form.suggest(eventStart)

        expect([form.shown(), form.held()]).toEqual([eventStart, eventStart])
    })

    test('follows the time of the event as that is moved, also after the field is made anew', async () => {
        const form = await shownWith(eventStart)
        await form.suggest(later)
        expect([form.shown(), form.held()]).toEqual([later, later])

        await form.makeAnew()
        await form.suggest(eventStart)
        expect([form.shown(), form.held()]).toEqual([eventStart, eventStart])
    })

    test('stays as it is saved when the time of the event is moved', async () => {
        const form = await shownWith(eventStart, { slotsStart: eventStart, slotsStartFollows: false })
        await form.suggest(later)

        expect([form.shown(), form.held()]).toEqual([eventStart, eventStart])
    })

    test('is left as it is set or emptied by hand', async () => {
        const form = await shownWith(null)
        const [typedIn] = page.all('INPUT')
        await form.type('2027-01-21T12:00')
        await form.suggest(eventStart)
        expect(form.held()).toEqual(new Date('2027-01-21T12:00'))

        await form.type('')
        await form.suggest(later)
        expect(String(form.held())).toBe('Invalid Date')
        expect(page.all('INPUT')[0]).toBe(typedIn)

        await form.makeAnew()
        expect([form.shown(), String(form.held())]).toEqual([undefined, 'Invalid Date'])
    })

    test('is emptied in the form as in the field, after it was given', async () => {
        const form = await shownWith(null)
        await form.suggest(eventStart)
        await form.type('')

        expect([form.shown(), String(form.held())]).toEqual([undefined, 'Invalid Date'])
    })
})

/** The field in a form of these values, with the start of the event as its form has it. */
async function shownWith(suggested: Date | null, values: Record<string, unknown> = { slotsStartFollows: true }) {
    const store = createFormStore(() => [], values)
    let shown = suggested
    let timesMade = 0
    const field = () => <OwnStoreContext.Provider value={store}>
        <Field key={timesMade} kind="slotsStartFollows" name="slotsStartFollows" label="Følger arrangementets start">
            {(follows, stopFollowing) => <Field
                kind="slotsStart"
                name="slotsStart"
                label="Første tidsluke starter"
                suggested={shown}
                follows={follows}
                onSetByHand={stopFollowing}
            />}
        </Field>
    </OwnStoreContext.Provider>
    page = await mountedInFakeDocument(field())
    return {
        suggest: (start: Date | null) => {
            shown = start
            return page.render(field())
        },
        makeAnew: () => {
            timesMade += 1
            return page.render(field())
        },
        type: (value: string) => page.typeIn(page.all('INPUT')[0], value),
        shown: () => dateOfInputValue(page.all('INPUT')[0].value ?? ''),
        held: () => store.value('slotsStart'),
    }
}
