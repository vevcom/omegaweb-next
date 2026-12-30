import { formPage } from './formPage'
import { capabilities, PaySubmitter, PayWithScanSubmitter } from './pressedFixtures'
import { propsOf } from 'tests/fakeDocument'
import { Form } from '@/components/Form/Form'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { MouseTarget } from './formPage'

type Page = Awaited<ReturnType<typeof formPage>>
type Sent = { data: { name: string }, retryKey?: string }

const unknownError = 'En ukjent feil har oppstått'

let sent: Sent[]
let page: Page

beforeEach(() => {
    jest.useFakeTimers()
    sent = []
    const answered = (given: Sent) => {
        sent.push(given)
        return Promise.resolve({ success: true as const, data: { paid: given.data.name } })
    }
    jest.spyOn(capabilities.pay, 'action').mockImplementation(answered)
    jest.spyOn(capabilities.payWithScan, 'action').mockImplementation(answered)
})

afterEach(async () => {
    await page.unmount()
    jest.restoreAllMocks()
    jest.useRealTimers()
})

describe('a form guarded against retries', () => {
    test('sends values a step refused after the save again as the same act, and the next ones as another', async () => {
        const afterSave = jest.fn<() => string | void>().mockReturnValueOnce('Kortet ble avvist')
        const form = () => <Form.Form submitter={PaySubmitter} props={{ afterSave }} defaultValues={{ name: 'Kari' }} />
        page = await formPage(form())

        await page.press('Opprett')
        expect(page.text()).toContain('Kortet ble avvist')
        await page.render(form())
        await page.press('Opprett')
        await page.passed(SUCCESS_FEEDBACK_TIME)
        await page.press('Opprett')

        expect(sent.map(({ data }) => data.name)).toEqual(['Kari', 'Kari', 'Kari'])
        const [refused, again, another] = sent.map(({ retryKey }) => retryKey)
        expect(refused).toEqual(expect.any(String))
        expect(again).toBe(refused)
        expect(another).not.toBe(refused)
    })

    test('says a value no key can be made of as an unknown error, sends nothing, and is sent without it', async () => {
        const form = (scan?: Blob) => <Form.Form submitter={PayWithScanSubmitter} defaultValues={{ name: 'Kari', scan }} />
        page = await formPage(form(new Blob(['kvittering'])))

        await page.press('Opprett')
        expect(page.text()).toContain(unknownError)
        expect(sent).toEqual([])
        await page.press('Opprett')
        expect(sent).toEqual([])

        await page.render(form())
        await page.press('Opprett')
        expect(page.text()).not.toContain(unknownError)
        expect(sent.map(({ data }) => data.name)).toEqual(['Kari'])
    })

    test('says a key it could not make as an unknown error, sends nothing, and can be pressed again', async () => {
        page = await formPage(<Form.Form submitter={PaySubmitter} props={{}} defaultValues={{ name: 'Kari' }} />)
        jest.spyOn(crypto, 'randomUUID').mockImplementationOnce(() => {
            throw new Error('No key')
        })

        await page.press('Opprett')
        expect(page.text()).toContain(unknownError)
        expect(sent).toEqual([])

        await page.press('Opprett')
        expect(page.text()).not.toContain(unknownError)
        expect(sent.map(({ data }) => data.name)).toEqual(['Kari'])
    })
})

describe('a field left as the mouse goes down in its form', () => {
    const presses: { on: string, target: MouseTarget, checked: 'at once' | 'a moment after the mouse goes up' }[] = [
        { on: 'a button that submits it', target: {}, checked: 'a moment after the mouse goes up' },
        { on: 'a button that does not submit', target: { type: 'button' }, checked: 'at once' },
        { on: 'a button of another form', target: { ofForm: 'another' }, checked: 'at once' },
        { on: 'its text', target: { on: 'text' }, checked: 'at once' },
        { on: 'its button, with another mouse button', target: { mouseButton: 2 }, checked: 'at once' },
    ]

    test.each(presses)('on $on is checked $checked', async ({ target, checked }) => {
        page = await formPage(<Form.Form submitter={PaySubmitter} props={{}} defaultValues={{ name: 'Kari' }} />)
        await page.typeIn(page.input('name'), '')

        await page.mouseDown(target)
        await page.leave('name')
        await page.mouseUp()
        expect(page.text().includes('Navnet er tomt')).toBe(checked === 'at once')

        await page.passed(0)
        expect(page.text()).toContain('Navnet er tomt')
    })
})

test('"Forkast" in the save bar puts back what the form started from, sends nothing, and is then gone', async () => {
    page = await formPage(<Form.Form submitter={PaySubmitter} props={{}} defaultValues={{ name: 'Kari' }} saveBar />)
    const shown = () => propsOf(page.input('name')).value
    const discards = () => page.all('BUTTON').length === 2

    expect([shown(), discards()]).toEqual(['Kari', false])
    await page.typeIn(page.input('name'), 'Ola')
    expect(page.text()).toContain('Du har ulagrede endringer.')
    expect([shown(), discards()]).toEqual(['Ola', true])

    expect(propsOf(page.labelled('BUTTON', 'Forkast')).type).toBe('button')
    await page.press('Forkast')
    expect(page.text()).toContain('Alt er lagret.')
    expect([shown(), discards()]).toEqual(['Kari', false])
    expect(sent).toEqual([])
})
