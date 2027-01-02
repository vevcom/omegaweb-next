'use client'
import Button from '@/components/UI/Button'
import ErrorFrame from '@/components/ErrorFrame/ErrorFrame'
import { actionErrorText, createActionError } from '@/services/actionError'
import { Smorekopp } from '@/services/error'

/**
 * The boundary for errors thrown during rendering. Service errors of a page's operation never reach it -
 * serverPage and serverLayout render ServiceErrorView for those - so what lands here are genuine
 * bugs, which only carry a plain Error message, and service errors thrown in the browser. A service
 * error a server component throws outside a page's operation comes here as a plain Error too.
*/
export default function ErrorBoundary({ error, reset }: {error: unknown, reset: () => void}) {
    return (
        <ErrorFrame title="Feil">
            <div className="whitespace-pre-line">
                <h3>{messageOf(error)}</h3>
            </div>
            <Button onClick={reset} className="absolute top-[calc(56px+20px+var(--gap))] right-[20px] w-auto">
                Prøv igjen
            </Button>
        </ErrorFrame>
    )
}

function messageOf(error: unknown) {
    if (error instanceof Smorekopp) return actionErrorText(createActionError(error.errorCode, error.errors))
    return error instanceof Error ? error.message : 'Ukjent feil'
}
