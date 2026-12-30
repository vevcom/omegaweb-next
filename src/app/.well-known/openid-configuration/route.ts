import { CACHED_FOR_AN_HOUR, providerRoute } from '@/app/api/oidc/provider'
import { jsonWith } from '@/api/jsonWith'
import { apiHandler } from '@/api/apiHandler'
import { noSession } from '@/api/noSession'
import { oidcOperations } from '@/services/auth/oidc/operations'

/** The discovery document, OpenID Connect Discovery section 4. */
export const GET = providerRoute(apiHandler({
    serviceOperation: oidcOperations.discovery,
    session: noSession,
    respond: jsonWith(CACHED_FOR_AN_HOUR),
}))
