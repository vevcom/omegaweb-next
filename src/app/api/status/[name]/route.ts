import { apiHandler } from '@/api/apiHandler'
import { NO_STORE, errorJsonWith, jsonWith } from '@/api/jsonWith'
import { callerOf, statusSession } from '@/api/status/statusCaller'
import { statusOperations } from '@/services/status/operations'

export const GET = apiHandler({
    serviceOperation: statusOperations.read,
    session: statusSession,
    params: ({ name }: { name: string }, request, session) => ({ name, ...callerOf(request, session) }),
    respond: jsonWith(NO_STORE),
    respondError: errorJsonWith(NO_STORE),
})
