import { usePickText } from '#pickText'
import { actionErrorText } from '@/services/actionError'
import type { ActionError } from '@/services/actionTypes'
import type { ReactNode } from 'react'

/**
 * An error where a section would have been, in the section's own shape: its fallback, dimmed and
 * still, with what the failed return says and what to do about it over it. The two share one grid
 * cell, so the error is as large as the fallback unless the text needs more room. It is rendered on
 * the server for a service error and by the section's boundary for a bug, so its only hook
 * is one that both have.
 */
export default function SuspendfulError({ shape, failed, action }: {
    shape: ReactNode,
    failed: ActionError,
    action: ReactNode,
}) {
    const pickText = usePickText()
    return (
        <div className="grid grid-cols-[minmax(0,1fr)]" role="alert">
            <div aria-hidden inert className="
                col-start-1 row-start-1 opacity-30
                **:animate-none!
            ">{shape}</div>
            <div className="
                relative col-start-1 row-start-1 flex flex-col items-center justify-center gap-2 p-2 text-center
            ">
                <p className="text-m whitespace-pre-line">{actionErrorText(failed, pickText)}</p>
                {action}
            </div>
        </div>
    )
}
