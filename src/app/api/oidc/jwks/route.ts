import { CACHED_FOR_AN_HOUR, providerRoute } from '@/app/api/oidc/provider'
import { jsonWith } from '@/api/jsonWith'
import { apiHandler } from '@/api/apiHandler'
import { noSession } from '@/api/noSession'
import { oidcOperations } from '@/services/auth/oidc/operations'

/** The key set, RFC 7517, that the provider's tokens are verified with. */
export const GET = providerRoute(apiHandler({
    serviceOperation: oidcOperations.jwks,
    session: noSession,
    respond: jsonWith(CACHED_FOR_AN_HOUR),
}))
