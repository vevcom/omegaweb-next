import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import {
    actionErrorMessages,
    actionErrorText,
    createActionError,
    getDefaultErrorMessage,
} from '@/services/actionError'
import LanguageProvider from '@/contexts/Language'
import { pickDefaultText } from '@/lib/languages'
import { errorCodes } from '@/services/error'
import { writtenAs } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

const twoMessages = createActionError('BAD DATA', [
    { path: ['name'], message: 'Navn mangler' },
    { message: 'Listen er full' },
])

describe('what a failed action says', () => {
    test('is its own messages, each with the path it names', () => {
        expect(actionErrorMessages(twoMessages)).toEqual([
            { path: ['name'], message: 'Navn mangler' },
            { message: 'Listen er full' },
        ])
        expect(actionErrorText(twoMessages, pickDefaultText)).toBe('Navn mangler\nListen er full')
    })

    test.each([undefined, []])('is the text of its error code when it gave no message (%j)', error => {
        const failed = createActionError('INSUFFICIENT FUNDS', error)

        expect(actionErrorMessages(failed)).toEqual([{ message: writtenAs('Kontoen har ikke nok midler') }])
        expect(actionErrorText(failed, pickDefaultText)).toBe('Kontoen har ikke nok midler')
    })

    test('is that no one is signed in, whatever the authorizer said of what was refused', () => {
        const failed = createActionError('UNAUTHENTICATED', 'Du trenger tillatelse \'USERS_USE\' for å få tilgang')

        expect(actionErrorText(failed, pickDefaultText)).toBe('Du er ikke innlogget')
        const unauthorized = createActionError('UNAUTHORIZED', 'Du trenger tillatelse \'USERS_USE\' for å få tilgang')
        expect(actionErrorText(unauthorized, pickDefaultText))
            .toBe('Du trenger tillatelse \'USERS_USE\' for å få tilgang')
    })

    test.each([...errorCodes])('$name has a text', ({ name, defaultMessage }) => {
        expect(defaultMessage).not.toBe('')
        expect(getDefaultErrorMessage(createActionError(name))).toBe(defaultMessage)
    })

    test('is shown with every message on a line of its own', () => {
        expect(renderToStaticMarkup(<ActionErrorMessage failed={twoMessages} />))
            .toBe('<span class="whitespace-pre-line text-error">Navn mangler\nListen er full</span>')
        expect(renderToStaticMarkup(<ActionErrorMessage failed={createActionError('NOT FOUND')} />))
            .toContain('Fant ikke ressursen')
    })

    test('is shown in the language of the reader, a message written in bokmål alone as it is', () => {
        const failed = createActionError('BAD DATA', [
            { path: ['name'], message: { nb: 'Må fylles ut', en: 'This is required' } },
            { message: 'Listen er full' },
        ])

        expect(renderToStaticMarkup(
            <LanguageProvider language="en"><ActionErrorMessage failed={failed} /></LanguageProvider>
        )).toContain('This is required\nListen er full')
    })
})
