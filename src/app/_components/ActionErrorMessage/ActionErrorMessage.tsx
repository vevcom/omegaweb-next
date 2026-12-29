import { usePickText } from '#pickText'
import { actionErrorText } from '@/services/actionError'
import type { ActionError } from '@/services/actionTypes'

/**
 * What a failed action says, a message on each line, in the colour of a form's general error. It is no live region:
 * what stands around it says how a screen reader is told.
 */
export default function ActionErrorMessage({ failed }: { failed: ActionError }) {
    const pickText = usePickText()
    return <span className="whitespace-pre-line text-error">{actionErrorText(failed, pickText)}</span>
}
