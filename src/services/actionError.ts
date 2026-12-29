import { commonErrors } from '@/lib/errors/commonErrors'
import { kinds } from '@/lib/errors/error'
import { asErrorMessages } from '@/lib/errors/oldForm'
import type { LanguageText, PickText } from '@/lib/languages'
import type { ErrorKind } from '@/lib/errors/error'
import type { ErrorMessage, ErrorMessages } from '@/lib/errors/oldForm'
import type { ActionError } from './actionTypes'

/**
 * The error half of an `ActionReturn`. An action made with `makeAction` builds it from what the
 * operation threw; this is for client code that produces an `ActionReturn` of its own, such as a
 * submit handler that also talks to Stripe, or a check that fails before any action is called.
 */
export function createActionError(errorCode: ErrorKind, error?: ErrorMessages): ActionError {
    return {
        success: false,
        errorCode,
        httpCode: kinds[errorCode].httpCode,
        error: error === undefined ? undefined : asErrorMessages(error),
    }
}

/** A failed action as one text in the reader's language, a message on each line. */
export function actionErrorText(failed: ActionError, pickText: PickText): string {
    return actionErrorMessages(failed).map(({ message }) => pickText(message)).join('\n')
}

/**
 * The messages of a failed action: its own, or the one of its error code where it gave none. One who is not signed
 * in is told that alone, whatever was refused, as when the browser refuses before it asks.
 */
export function actionErrorMessages(failed: ActionError): ErrorMessage[] {
    if (failed.errorCode === 'UNAUTHENTICATED' || !failed.error?.length) {
        return [{ message: getDefaultErrorMessage(failed) }]
    }
    return failed.error
}

/** The text of a failed action's error code. */
export function getDefaultErrorMessage(failed: ActionError): LanguageText {
    return commonErrors[failed.errorCode]().text
}
