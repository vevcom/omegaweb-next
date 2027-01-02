import { docsRoute, textResponse } from '@/app/(omegaweb)/docs/docsRoute'
import { redirectUrlFor } from '@/app/domainContextOfRequest'
import { apiHandler } from '@/api/apiHandler'
import { docsRoutes } from '@/app/(omegaweb)/docs/routes'
import { docsOperations } from '@/services/docs/operations'
import type { NextRequest } from 'next/server'

/** The list of the docs' pages for agents, with links to the domain the request came to. */
export const GET = (request: NextRequest) => apiHandler.apiKey({
    ...docsRoute,
    serviceOperation: docsOperations.readList,
    params: () => ({ origin: redirectUrlFor(request, docsRoutes.frontpage.href).origin }),
    respond: list => textResponse(list, 'text/plain'),
})(request)
