import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import {
    actionErrorMessages,
    actionErrorText,
    createActionError,
    getDefaultErrorMessage,
} from '@/services/actionError'
import { errorCodes } from '@/services/error'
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
        expect(actionErrorText(twoMessages)).toBe('Navn mangler\nListen er full')
    })

    test.each([undefined, []])('is the text of its error code when it gave no message (%j)', error => {
        const failed = createActionError('INSUFFICIENT FUNDS', error)

        expect(actionErrorMessages(failed)).toEqual([{ message: 'Kontoen har ikke nok midler' }])
        expect(actionErrorText(failed)).toBe('Kontoen har ikke nok midler')
    })

    test('is that no one is signed in, whatever the authorizer said of what was refused', () => {
        const failed = createActionError('UNAUTHENTICATED', 'Du trenger tillatelse \'USERS_USE\' for å få tilgang')

        expect(actionErrorText(failed)).toBe('Du er ikke innlogget')
        expect(actionErrorText(createActionError('UNAUTHORIZED', 'Du trenger tillatelse \'USERS_USE\' for å få tilgang')))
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
})
