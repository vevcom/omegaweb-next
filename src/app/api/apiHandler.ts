import '@ow-server-only'
import { apiErrors } from './errors'
import { ServerSession } from '@/auth/session/ServerSession'
import { kinds, Smorekopp } from '@/lib/errors/error'
import { errorMessagesOf } from '@/lib/fields/issueMessage'
import { pickDefaultText } from '@/lib/languages'
import logger from '@/lib/logger'
import { ParseError } from '@/services/error'
import type { ServiceOperation } from '@/services/serviceOperation'
import type { ErrorKind } from '@/lib/errors/error'
import type { ErrorMessage } from '@/lib/errors/oldForm'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Awaitable } from '@/lib/awaitable'
import type { z } from 'zod'

/** A failure as a route answers it: the code and the messages, in bokmål, which a route shapes as its protocol has it. */
export type ApiError = {
    errorCode: ErrorKind,
    errors: (Omit<ErrorMessage, 'message'> & { message: string })[],
}

type Input<ParamsSchema extends z.ZodTypeAny | undefined> = Awaitable<z.input<NonNullable<ParamsSchema>>>

type APIHandler<
    RawParams,
    Return,
    ParamsSchema extends z.ZodTypeAny | undefined = undefined,
    DataSchema extends z.ZodTypeAny | undefined = undefined,
> = {
    serviceOperation: ServiceOperation<boolean, Return, ParamsSchema, DataSchema>,
    /** How the body is read for the operation's data: as JSON unless given, or as a form. */
    body?: 'json' | 'form',
    /** The operation's data from the body as read, which is the data itself unless given. */
    data?: (body: unknown, request: Request) => unknown,
    /** The session the operation runs as: the one the Authorization header's API key gives unless given. */
    session?: (request: Request) => Promise<SessionMaybeUser>,
    /** The response to a result: the result as JSON unless given. */
    respond?: (result: Return, request: Request) => Response,
    /** The response to a failure: the code and the messages as JSON, with the code's status, unless given. */
    respondError?: (error: ApiError, request: Request) => Response,
} & (ParamsSchema extends undefined ? {
    params?: undefined,
    query?: undefined,
} : {
    /** The operation's params from the route's, such as `[username]`. */
    params: (rawParams: RawParams, request: Request) => Input<ParamsSchema>,
    query?: undefined,
} | {
    params?: undefined,
    /** The operation's params from the query string. */
    query: (searchParams: URLSearchParams, request: Request) => Input<ParamsSchema>,
})

type RouteContext<RawParams> = { params: Promise<RawParams> }

const passThrough = (body: unknown) => body

const sessionFromApiKey = (request: Request) => ServerSession.fromApiKey(request.headers.get('authorization'))

/**
 * A route handler that is a service operation: the request is turned into the operation's params,
 * data and session, and the result or the failure into the response. The defaults are the JSON
 * API's; a protocol with a shape of its own, such as OAuth, gives the hooks it needs.
 */
export function apiHandler<
    RawParams,
    Return,
    ParamsSchema extends z.ZodTypeAny | undefined = undefined,
    DataSchema extends z.ZodTypeAny | undefined = undefined,
>({
    serviceOperation,
    params,
    query,
    body = 'json',
    data = passThrough,
    session = sessionFromApiKey,
    respond = respondJson,
    respondError = respondErrorJson,
}: APIHandler<RawParams, Return, ParamsSchema, DataSchema>) {
    return async (request: Request, context?: RouteContext<RawParams>): Promise<Response> => {
        try {
            const currentSession = await session(request)
            const rawBody = serviceOperation.dataSchema ? await readBody(request, body) : undefined
            let parsedParams: unknown
            if (query) {
                parsedParams = await query(new URL(request.url).searchParams, request)
            } else if (params) {
                parsedParams = await params(await (context?.params ?? Promise.resolve(undefined as RawParams)), request)
            }
            const result = await serviceOperation<'UNSAFE'>({
                params: parsedParams,
                data: rawBody === undefined ? undefined : data(rawBody, request),
                session: currentSession,
                retryKey: request.headers.get('idempotency-key') ?? undefined,
            })
            return respond(result, request)
        } catch (error: unknown) {
            return respondError(apiErrorOf(error), request)
        }
    }
}

/** The body as the operation's data is read from it. A body that is not what it should be is BAD DATA. */
async function readBody(request: Request, body: 'json' | 'form'): Promise<unknown> {
    try {
        return body === 'form' ? await request.formData() : await request.json()
    } catch (error) {
        if (error instanceof SyntaxError || error instanceof TypeError) {
            throw new Smorekopp(body === 'form' ? apiErrors.bodyIsNoForm() : apiErrors.bodyIsNoJson())
        }
        throw error
    }
}

/** What a failure says. Anything but a service error is a bug or a failing dependency, whose message is for the log only. */
function apiErrorOf(error: unknown): ApiError {
    // Each field's issue goes out under the error's own code: BAD DATA for the body, BAD PARAMETERS for the path or query.
    if (error instanceof ParseError) {
        return { errorCode: error.errorCode, errors: inDefaultLanguage(errorMessagesOf(error.parseError.error)) }
    }
    if (error instanceof Smorekopp) return { errorCode: error.errorCode, errors: inDefaultLanguage(error.errors) }
    logger.error('API request failed with an unexpected error:', error)
    return { errorCode: 'UNKNOWN ERROR', errors: [{ message: 'Noe uventet skjedde' }] }
}

function inDefaultLanguage(errors: ErrorMessage[]): ApiError['errors'] {
    return errors.map(error => ({ ...error, message: pickDefaultText(error.message) }))
}

function respondErrorJson({ errorCode, errors }: ApiError): Response {
    return new Response(JSON.stringify({ errorCode, errors }), { status: kinds[errorCode].httpCode })
}

function respondJson<Return>(result: Return): Response {
    // Response.json encodes it - an operation returning nothing answers null.
    return Response.json(result ?? null, { status: 200 })
}
