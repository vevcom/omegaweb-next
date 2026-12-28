import { callerOf, statusSession } from './statusCaller'
import { apiHandler } from '@/api/apiHandler'
import { NO_STORE, errorJsonWith, jsonWith } from '@/api/jsonWith'
import { statusOperations } from '@/services/status/operations'

/** What of the status there is to ask, for whoever asks, as the protocol lists it. */
export const GET = apiHandler({
    serviceOperation: statusOperations.list,
    session: statusSession,
    params: (_: unknown, request, session) => callerOf(request, session),
    respond: jsonWith(NO_STORE),
    respondError: errorJsonWith(NO_STORE),
})
