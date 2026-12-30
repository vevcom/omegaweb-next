import type { ActionError } from '@/services/actionTypes'

/** Whether the same page would be refused again. An authorizer's refusal may not be, once the session is another. */
export function standsOnRetry({ httpCode, errorCode }: ActionError) {
    return httpCode < 500 && errorCode !== 'UNAUTHENTICATED' && errorCode !== 'UNAUTHORIZED'
}
