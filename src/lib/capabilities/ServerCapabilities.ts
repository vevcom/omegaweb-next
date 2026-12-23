import '@ow-server-only'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { LocalCache } from '@/lib/localCache'
import type { Marked } from '@/services/serviceContract'
import type {
    ServiceOperation,
    ServiceOperationExecuteArgs,
} from '@/services/serviceOperation'

/**
 * A service's capabilities as a server component calls them. `ServerCapabilities.from` makes them from a service's
 * whole capabilities and its operations, once, in the service's file `serverCapabilities.ts` beside its
 * `capabilities.ts`: at each entry the entry's operation, entered with the session of the request.
 */
export const ServerCapabilities = { from }

/**
 * Each answers what its operation answers and throws what it throws, so a page's 404 and its redirect to the login
 * are those of the service error. It walks the capabilities, so the operations' `internal`, which no capability has,
 * is never forwarded.
 */
function from<Capabilities, Operations extends OperationsOf<Capabilities>>(
    capabilities: Capabilities,
    operations: Operations,
): ServerCapabilitiesOf<Capabilities, Operations>
// The signature above gives the types, which a copy made with Object.fromEntries cannot.
function from(capabilities: object, operations: OperationGroup): object {
    return forwardsOf(capabilities, operations)
}

function forwardsOf(capabilities: object, operations: OperationGroup): object {
    return Object.fromEntries(Object.entries(capabilities).flatMap(([key, capability]: [string, object]) => {
        const operation = operations[key]
        if (!operation) return []
        return [[key, typeof operation === 'function' ? forwardOf(operation) : forwardsOf(capability, operation)]]
    }))
}

/**
 * Hands on what an operation takes of its caller and nothing else, so no caller sets the session or the client. The
 * render's local cache is in force for the call, and nothing else puts one in force, since every operation a server
 * component calls is called here, wherever in the page it stands.
 */
function forwardOf(operation: EnteredOperation) {
    return async ({ params, data, implementationParams }: ServiceOperationExecuteArgs<
        'UNSAFE', undefined, undefined, undefined
    >): Promise<unknown> => {
        const session = await RenderCacheServerSession.fromNextAuth()
        return LocalCache.forRender().during(() => operation<'UNSAFE'>({ params, data, implementationParams, session }))
    }
}

/** An operation as a forward calls it, unchecked: a forward's own type holds its caller to the schemas. */
type EnteredOperation = ServiceOperation<boolean, unknown>

/** Every operation is one, whatever its schemas, so nobody can call it by this type. */
type AnyOperation = {
    (args: never): Promise<unknown>,
    internalCall: (args: never) => Promise<unknown>,
}

type OperationGroup = { readonly [key: string]: EnteredOperation | OperationGroup | undefined }

/**
 * The operation of each entry, and for a group the operations of its entries the same way. Each is held to the mark of
 * its entry, as `defineCapabilities` holds each action. One may be left out, such as that of an entry only server code
 * calls, and is then not among the server capabilities.
 */
type OperationsOf<Capabilities> = {
    readonly [Key in keyof Capabilities]?: Capabilities[Key] extends Marked<infer Mark>
        ? AnyOperation & Marked<Mark>
        : OperationsOf<Capabilities[Key]>
}

type ServerCapabilitiesOf<Capabilities, Operations> = {
    readonly [Key in keyof Capabilities & keyof Operations]: Capabilities[Key] extends Marked<unknown>
        ? ForwardOf<Operations[Key]>
        : ServerCapabilitiesOf<Capabilities[Key], Operations[Key]>
}

type ForwardOf<Operation> = Operation extends ServiceOperation<
    boolean,
    infer Return,
    infer ParamsSchema,
    infer DataSchema,
    infer ImplementationParamsSchema
> ? (
    args:
        & ServiceOperationExecuteArgs<'SAFE', ParamsSchema, DataSchema, ImplementationParamsSchema>
        & Readonly<Partial<Record<'session' | 'caller' | 'prisma', never>>>
) => Promise<Return> : never
