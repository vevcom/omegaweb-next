import { invalidClientResponse, oauthErrorResponse, providerRoute } from '@/app/api/oidc/provider'
import { NO_STORE, jsonWith } from '@/api/jsonWith'
import { apiHandler } from '@/api/apiHandler'
import { noSession } from '@/api/noSession'
import { oidcLib } from '@/services/auth/oidc/lib'
import { oidcOperations } from '@/services/auth/oidc/operations'
import { Smorekopp } from '@/services/error'
import { fromWire } from '@/services/auth/oidc/wire'

/**
 * The token endpoint, RFC 6749 section 4.1.3: the form of section 4.1.3 in, the token response of section
 * 5.1 out. A client that proves itself with the Basic header may name itself there alone.
 */
export const POST = providerRoute(apiHandler({
    serviceOperation: oidcOperations.token,
    session: noSession,
    body: 'form',
    data: (form, request) => {
        const authorization = request.headers.get('authorization')
        const fields = fromWire(
            name => field(form, name),
            ['grantType', 'clientId', 'clientSecret', 'redirectUri', 'code', 'codeVerifier'],
        )
        const header = authorization ? oidcLib.basicCredentialsOf(authorization) : null
        const clientId = fields.clientId || header?.clientId || null
        if (authorization && !header && !clientId) {
            throw new Smorekopp('UNAUTHENTICATED', 'The Authorization header cannot be read, and no client_id is given')
        }
        return { ...fields, authorization, clientId }
    },
    respond: jsonWith(NO_STORE),
    respondError: (error, request) => (error.errorCode === 'UNAUTHENTICATED'
        ? invalidClientResponse(error, request)
        : oauthErrorResponse(error)),
}))

/** A field of the form as a string, null when absent or a file. */
function field(form: unknown, name: string): string | null {
    const value = (form as FormData).get(name)
    return typeof value === 'string' ? value : null
}
