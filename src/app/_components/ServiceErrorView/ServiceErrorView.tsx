import ErrorFrame from '@/components/ErrorFrame/ErrorFrame'
import { actionErrorMessages, createActionError } from '@/services/actionError'
import type { Smorekopp } from '@/services/error'

/**
 * Renders a service error in place of a page or layout. Used by `serverPage` and `serverLayout`
 * when their operation throws a service error - unlike the error boundary in error.tsx, this is
 * rendered on the server and receives the actual error instance, so no information
 * has to be smuggled through an encoded native Error.
 */
export default function ServiceErrorView({ error }: { error: Smorekopp }) {
    const [{ message }] = actionErrorMessages(createActionError(error.errorCode, error.errors))

    return (
        <ErrorFrame title="Feil" stacksOnPhone>
            <div className="wrap-anywhere">
                <h3>{message}</h3>
                <p className="text-base-content opacity-60 text-s">{error.httpCode} - {error.errorCode}</p>
            </div>
        </ErrorFrame>
    )
}
