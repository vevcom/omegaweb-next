import '@ow-server-only'
import { asNextRequest } from '@/api/asNextRequest'
import { statusSession } from '@/api/status/statusCaller'
import { domainContextOf } from '@/app/domainContextOfRequest'
import { getHttpErrorCode, ParseError, ServiceError, Smorekopp } from '@/services/error'
import { ServerSession } from '@/auth/session/ServerSession'
import { Session } from '@/auth/session/Session'
import { logoutSession, sessionFromCookie } from '@/auth/sso/session'
import logger from '@/lib/logger'
import type { ServiceOperation } from '@/services/serviceOperation'
import type { ErrorCode, ErrorMessage } from '@/services/error'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Awaitable } from '@/lib/awaitable'
import type { ServedOn } from '@/lib/sites/context'
import type { z } from 'zod'

/** A failure as a route answers it: the code and the messages, which a route shapes as its protocol has it. */
export type ApiError = {
    errorCode: ErrorCode,
    errors: ErrorMessage[],
}

type Input<ParamsSchema extends z.ZodTypeAny | undefined> = Awaitable<z.input<NonNullable<ParamsSchema>>>

type ApiRoute<
    RawParams,
    Return,
    ParamsSchema extends z.ZodTypeAny | undefined = undefined,
    DataSchema extends z.ZodTypeAny | undefined = undefined,
> = {
    serviceOperation: ServiceOperation<boolean, Return, ParamsSchema, DataSchema>,
    /** `'auth-domain'` for a route found only on the domain that signs users in. Served on every domain unless given. */
    servedOn?: ServedOn,
    /** How the body is read for the operation's data: as JSON unless given, or as a form. */
    body?: 'json' | 'form',
    /** The operation's data from the body as read, which is the data itself unless given. */
    data?: (body: unknown, request: Request) => unknown,
    /** The response to a result: the result as JSON unless given. */
    respond?: (result: Return, request: Request) => Response,
    /** The response to a failure: the code and the messages as JSON, with the code's status, unless given. */
    respondError?: (error: ApiError, request: Request) => Awaitable<Response>,
} & (ParamsSchema extends undefined ? {
    params?: undefined,
    query?: undefined,
} : {
    /** The operation's params from the route's, such as `[username]`. */
    params: (rawParams: RawParams, request: Request, session: SessionMaybeUser) => Input<ParamsSchema>,
    query?: undefined,
} | {
    params?: undefined,
    /** The operation's params from the query string. */
    query: (searchParams: URLSearchParams, request: Request) => Input<ParamsSchema>,
})

type RouteContext<RawParams> = { params: Promise<RawParams> }

/**
 * What makes a route of a service operation: a handler for each place a session comes from. A route takes the one that says
 * who is calling. Whether they may is the operation's matter.
 */
export const apiHandler = {
    /** The API key in the Authorization header, and the default permissions without one. */
    apiKey: buildApiHandler(request => ServerSession.fromApiKey(request.headers.get('authorization'))),
    /** The session cookie of the domain that is asked. */
    cookie: buildApiHandler(request => sessionFromCookie(asNextRequest(request))),
    /** No one's session, knowing only the login session that the cookie is of. */
    logout: buildApiHandler(request => logoutSession(asNextRequest(request))),
    /** No one's session: the caller is known by a token of the protocol's own, which the route hands to the operation. */
    ownToken: buildApiHandler(() => Promise.resolve(Session.empty())),
    /** The session of a signed in user who sends no Authorization header, and no one's for anyone else. */
    status: buildApiHandler(statusSession),
} as const

/**
 * Makes a handler, by where the session of a request comes from. What it makes turns the request into the operation's
 * params, data and session, and the result or the failure into the response. The defaults are the JSON API's; a
 * protocol with a shape of its own, such as OAuth, gives the hooks it needs.
 */
function buildApiHandler(sessionOf: (request: Request) => Promise<SessionMaybeUser>) {
    return <
        RawParams,
        Return,
        ParamsSchema extends z.ZodTypeAny | undefined = undefined,
        DataSchema extends z.ZodTypeAny | undefined = undefined,
    >({
        serviceOperation,
        servedOn,
        params,
        query,
        body = 'json',
        data = passThrough,
        respond = respondJson,
        respondError = respondErrorJson,
    }: ApiRoute<RawParams, Return, ParamsSchema, DataSchema>) => async (
        request: Request,
        context?: RouteContext<RawParams>,
    ): Promise<Response> => {
        if (!isServedHere(request, servedOn)) return respondNotFound()
        try {
            const session = await sessionOf(request)
            const rawBody = serviceOperation.dataSchema ? await readBody(request, body) : undefined
            let parsedParams: unknown
            if (query) {
                parsedParams = await query(new URL(request.url).searchParams, request)
            } else if (params) {
                const rawParams = await (context?.params ?? Promise.resolve(undefined as RawParams))
                parsedParams = await params(rawParams, request, session)
            }
            const result = await serviceOperation<'UNSAFE'>({
                params: parsedParams,
                data: rawBody === undefined ? undefined : data(rawBody, request),
                session,
                retryKey: request.headers.get('idempotency-key') ?? undefined,
            })
            return respond(result, request)
        } catch (error: unknown) {
            return await respondError(apiErrorOf(error), request)
        }
    }
}

function isServedHere(request: Request, servedOn: ServedOn | undefined): boolean {
    return servedOn === undefined || domainContextOf(asNextRequest(request)).isAuthDomain()
}

function respondNotFound(): Response {
    return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } })
}

function passThrough(body: unknown) {
    return body
}

/** The body as the operation's data is read from it. A body that is not what it should be is BAD DATA. */
async function readBody(request: Request, body: 'json' | 'form'): Promise<unknown> {
    try {
        return body === 'form' ? await request.formData() : await request.json()
    } catch (error) {
        if (error instanceof SyntaxError || error instanceof TypeError) {
            throw new ServiceError('BAD DATA', body === 'form'
                ? 'The body is application/x-www-form-urlencoded'
                : 'The API only accepts valid json data.')
        }
        throw error
    }
}

/** What a failure says. Anything but a service error is a bug or a failing dependency, whose message is for the log only. */
function apiErrorOf(error: unknown): ApiError {
    // Each field's issue goes out under the error's own code: BAD DATA for the body, BAD PARAMETERS for the path or query.
    if (error instanceof ParseError) {
        return {
            errorCode: error.errorCode,
            errors: error.parseError.error.issues.map(issue => ({ path: issue.path, message: issue.message })),
        }
    }
    if (error instanceof Smorekopp) return { errorCode: error.errorCode, errors: error.errors }
    logger.error('API request failed with an unexpected error:', error)
    return { errorCode: 'UNKNOWN ERROR', errors: [{ message: 'Noe uventet skjedde' }] }
}

function respondErrorJson({ errorCode, errors }: ApiError): Response {
    return new Response(JSON.stringify({ errorCode, errors }), { status: getHttpErrorCode(errorCode) })
}

function respondJson<Return>(result: Return): Response {
    // Response.json encodes it - an operation returning nothing answers null.
    return Response.json(result ?? null, { status: 200 })
}
