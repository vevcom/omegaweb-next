import { docsRoute, textResponse } from '@/app/(omegaweb)/docs/docsRoute'
import { redirectUrlFor } from '@/app/domainContextOfRequest'
import { apiHandler } from '@/api/apiHandler'
import { appHref } from '@/lib/sites/href'
import { docsOperations } from '@/services/docs/operations'
import type { NextRequest } from 'next/server'

/** The list of the docs' pages for agents, with links to the domain the request came to. */
export const GET = (request: NextRequest) => apiHandler({
    ...docsRoute,
    serviceOperation: docsOperations.readList,
    params: () => ({ origin: redirectUrlFor(request, appHref('/docs')).origin }),
    respond: list => textResponse(list, 'text/plain'),
})(request)
