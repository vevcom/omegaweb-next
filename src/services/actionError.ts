import { errorCodes, getHttpErrorCode } from '@/services/error'
import type { ErrorCode, ErrorMessage } from '@/services/error'
import type { ActionError } from './actionTypes'

/**
 * The error half of an `ActionReturn`. An action made with `makeAction` builds it from what the
 * operation threw; this is for client code that produces an `ActionReturn` of its own, such as a
 * submit handler that also talks to Stripe, or a check that fails before any action is called.
 */
export function createActionError(errorCode: ErrorCode, error?: string | ErrorMessage[]): ActionError {
    return {
        success: false,
        errorCode,
        httpCode: getHttpErrorCode(errorCode),
        error: typeof error === 'string' ? [{ message: error }] : error,
    }
}

/** A failed action as one text, a message on each line. */
export function actionErrorText(failed: ActionError): string {
    return actionErrorMessages(failed).map(({ message }) => message).join('\n')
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
export function getDefaultErrorMessage(failed: ActionError): string {
    return errorCodes.find(({ name }) => name === failed.errorCode)?.defaultMessage ?? 'En ukjent feil har oppstått'
}
