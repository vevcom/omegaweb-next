import '@ow-server-only'
import { Session } from '@/auth/session/Session'
import { getHttpErrorCode } from '@/services/error'
import type { ApiError } from '@/api/apiHandler'

/** What the docs' routes give `apiHandler`: no session, since the docs are for everyone, and a failure as plain text. */
export const docsRoute = {
    session: () => Promise.resolve(Session.empty()),
    respondError: ({ errorCode, errors }: ApiError) => textResponse(
        [errorCode, ...errors.map(({ message }) => message)].join('\n'),
        'text/plain',
        getHttpErrorCode(errorCode),
    ),
}

export function textResponse(text: string, type: 'text/plain' | 'text/markdown', status = 200): Response {
    return new Response(text, { status, headers: { 'Content-Type': `${type}; charset=utf-8` } })
}
