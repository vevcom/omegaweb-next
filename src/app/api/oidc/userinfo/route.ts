import { oauthErrorOf, providerRoute } from '@/app/api/oidc/provider'
import { NO_STORE, jsonWith } from '@/api/jsonWith'
import { apiHandler } from '@/api/apiHandler'
import { noSession } from '@/api/noSession'
import { bearerTokenOf } from '@/api/bearerToken'
import { oidcOperations } from '@/services/auth/oidc/operations'
import { NextResponse } from 'next/server'
import type { ApiError } from '@/api/apiHandler'

/** The userinfo endpoint, OpenID Connect Core section 5.3: the claims of the user the bearer token is for. */
const handler = providerRoute(apiHandler({
    serviceOperation: oidcOperations.userinfo,
    session: noSession,
    query: (_, request) => ({ accessToken: bearerTokenOf(request) ?? '' }),
    respond: jsonWith(NO_STORE),
    respondError: respondUserinfoError,
}))

/**
 * A refusal as RFC 6750 section 3 has it: 401, with the error in the challenge. A failure of the
 * server's own is a 500 that says nothing more: a 401 would tell the client its token is bad, and
 * the description may name what the server lacks.
 */
function respondUserinfoError(error: ApiError): Response {
    const { error: code, description } = oauthErrorOf(error)
    if (code === 'server_error') return new NextResponse(null, { status: 500 })
    const challenge = code === 'invalid_request' ? 'Bearer' : `Bearer error="${code}", error_description="${description}"`
    return new NextResponse(null, { status: 401, headers: { 'WWW-Authenticate': challenge } })
}

export { handler as GET, handler as POST }
