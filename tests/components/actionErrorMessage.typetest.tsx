import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import { actionErrorMessages, actionErrorText, getDefaultErrorMessage } from '@/services/actionError'
import type { ActionData, ActionReturn } from '@/services/actionTypes'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

export function shown(result: ActionReturn<string>, succeeded: ActionData<string>) {
    // @ts-expect-error -- It may have succeeded.
    actionErrorText(result)
    // @ts-expect-error -- It succeeded.
    actionErrorMessages(succeeded)
    // @ts-expect-error -- The failed return is given, and not its code.
    getDefaultErrorMessage('NOT FOUND')
    // @ts-expect-error -- It may have succeeded.
    const unread = <ActionErrorMessage failed={result} />
    // @ts-expect-error -- It succeeded.
    const refused = <ActionErrorMessage failed={succeeded} />

    return result.success ? [unread, refused] : <ActionErrorMessage failed={result} />
}
