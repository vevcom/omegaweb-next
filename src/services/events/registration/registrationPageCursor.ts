import type { EventRegistrationPageCursor } from './types'

/**
 * What the pages of the registrations of an event go on from after this one. One on the waiting list has no quota, and
 * the waiting list is not sorted by it, so its `quotaOrder` says nothing.
 */
export function registrationPageCursor({ id, queuedAt, quota, waitingListVariant }: {
    id: number,
    queuedAt: Date,
    quota: { order: number, variant: { order: number } } | null,
    waitingListVariant: { order: number } | null,
}): EventRegistrationPageCursor {
    return {
        variantOrder: (quota?.variant ?? waitingListVariant)?.order ?? 0,
        quotaOrder: quota?.order ?? 0,
        queuedAt,
        id,
    }
}
