import { CACHED_FOR_AN_HOUR } from '@/app/api/oidc/provider'
import { jsonWith } from '@/api/jsonWith'
import { apiHandler } from '@/api/apiHandler'
import { oidcOperations } from '@/services/auth/oidc/operations'

/** The discovery document, OpenID Connect Discovery section 4. */
export const GET = apiHandler.apiKey({
    servedOn: 'auth-domain',
    serviceOperation: oidcOperations.discovery,
    respond: jsonWith(CACHED_FOR_AN_HOUR),
})
