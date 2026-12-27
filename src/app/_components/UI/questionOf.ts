import type { Confirmation } from './ConfirmedSubmit'

/** The question a confirmation asks, or undefined when it asks none. */
export function questionOf(confirmation: Confirmation | undefined) {
    if (confirmation === undefined || typeof confirmation === 'string') return confirmation
    return confirmation.confirm ? confirmation.text ?? 'Er du sikker?' : undefined
}
