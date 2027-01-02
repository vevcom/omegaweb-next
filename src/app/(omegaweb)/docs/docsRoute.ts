import '@ow-server-only'
import { getHttpErrorCode } from '@/services/error'
import type { ApiError } from '@/api/apiHandler'

/** What the docs' routes give `apiHandler`: a failure as plain text. */
export const docsRoute = {
    respondError: ({ errorCode, errors }: ApiError) => textResponse(
        [errorCode, ...errors.map(({ message }) => message)].join('\n'),
        'text/plain',
        getHttpErrorCode(errorCode),
    ),
}

export function textResponse(text: string, type: 'text/plain' | 'text/markdown', status = 200): Response {
    return new Response(text, { status, headers: { 'Content-Type': `${type}; charset=utf-8` } })
}
