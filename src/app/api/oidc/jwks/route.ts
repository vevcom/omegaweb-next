import { CACHED_FOR_AN_HOUR } from '@/app/api/oidc/provider'
import { jsonWith } from '@/api/jsonWith'
import { apiHandler } from '@/api/apiHandler'
import { oidcOperations } from '@/services/auth/oidc/operations'

/** The key set, RFC 7517, that the provider's tokens are verified with. */
export const GET = apiHandler.apiKey({
    servedOn: 'auth-domain',
    serviceOperation: oidcOperations.jwks,
    respond: jsonWith(CACHED_FOR_AN_HOUR),
})
