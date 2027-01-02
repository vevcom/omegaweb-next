import type { FormValues } from './formStore'
import type { SaveStatus } from '@/components/UI/SaveStatusIcon'

/** Where a form that saves itself is. One save is under way at a time. */
export type SelfSaving =
    /** The status is still that of the save for as long as its answer is being taken in. */
    | { at: 'REST', status: SaveStatus }
    | { at: 'SENDING' }
    /**
     * Something has changed since what is sent. `next` is what the form held when asked to save meanwhile, read then
     * since its fields may be gone when the answer comes.
     */
    | { at: 'SENDING_OLDER', next?: ToSave }

/** The values to save, with the count of the changes they hold. */
export type ToSave = { values: FormValues, changes: number }

export function statusOf(saving: SelfSaving): SaveStatus {
    if (saving.at === 'REST') return saving.status
    return saving.at === 'SENDING' ? 'saving' : 'unsaved'
}

/** A change drops the values that wait, since the timer or a leave reads the newer ones. */
export function afterChange(saving: SelfSaving): SelfSaving {
    return saving.at === 'REST' ? { at: 'REST', status: 'unsaved' } : { at: 'SENDING_OLDER' }
}
