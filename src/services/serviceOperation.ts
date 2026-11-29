import '@ow-server-only'
import { ParseError, ServiceError, Smorekopp } from './error'
import { LocalCache, localCacheKey } from './localCache'
import { SharedAnswer, SharedCache } from './sharedCache'
import { prisma as globalPrisma } from '@/prisma-pn-client-instance'
import { addSeenByAnAnswer, watchTablesRead } from '@/prisma/tableWatch/watch'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import logger from '@/lib/logger'
import { zfd } from 'zod-form-data'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import { AsyncLocalStorage } from 'async_hooks'
import type { ServiceErrorCode } from './error'
import type { Authorizer } from '@/auth/authorizer/Authorizer'
import type { z } from 'zod'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Prisma, PrismaClient } from '@/prisma-generated-pn-client'
import type { Awaitable } from '@/lib/awaitable'
import type { KeysOfUnion } from '@/lib/keysOfUnion'

export type InferredOrInput<Schema extends z.ZodTypeAny | undefined, InferredOrInputMode extends 'INFERRED' | 'INPUT'> =
    Schema extends undefined
    ? object
    : InferredOrInputMode extends 'INFERRED' ? z.infer<NonNullable<Schema>> : z.input<NonNullable<Schema>>

export type ParamsObject<ParamsSchema extends z.ZodTypeAny | undefined, InferredOrInputMode extends 'INFERRED' | 'INPUT'> =
    ParamsSchema extends undefined
    ? object
    : { params: InferredOrInput<ParamsSchema, InferredOrInputMode> }

export type ImplementationParamsObject<
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    InferredOrInputMode extends 'INFERRED' | 'INPUT'
> =
    ImplementationParamsSchema extends undefined
    ? object
    : { implementationParams: InferredOrInput<ImplementationParamsSchema, InferredOrInputMode> }

export type DataObject<DataSchema extends z.ZodTypeAny | undefined, InferredOrInputMode extends 'INFERRED' | 'INPUT'> =
    DataSchema extends undefined
    ? object
    : { data: InferredOrInput<DataSchema, InferredOrInputMode> }

/**
 * This is the type for the argument that are passed to the execute operation of a service operation.
 */
export type ServiceOperationExecuteArgs<
    Unsafe extends 'UNSAFE' | 'SAFE',
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined
> = (
        Unsafe extends 'UNSAFE' ? {
            params?: unknown,
            implementationParams?: unknown,
            data?: unknown,
        } : (
            & ParamsObject<ParamsSchema, 'INPUT'>
            & ImplementationParamsObject<ImplementationParamsSchema, 'INPUT'>
            & DataObject<DataSchema, 'INPUT'>
        )
    )

/**
 * The arguments a caller passes to a service operation. Data is parsed with zfd.formData, so a caller
 * may also pass the FormData from a form as it is.
 */
export type ServiceOperationCallArgs<
    Unsafe extends 'UNSAFE' | 'SAFE',
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined
> =
    | ServiceOperationExecuteArgs<Unsafe, ParamsSchema, DataSchema, ImplementationParamsSchema>
    | (DataSchema extends undefined ? never : (
        & ParamsObject<ParamsSchema, 'INPUT'>
        & ImplementationParamsObject<ImplementationParamsSchema, 'INPUT'>
        & { data: FormData }
    ))

/**
 * The body of an operation. It is not handed the session: who is asking is the authorizer's to judge.
 * A body that needs to know of the caller, such as a user's id, takes it as a param, and the authorizer
 * checks it against the session, as `Require.userId()` does. So a body sees nothing of who asks but the
 * filter its authorizer may hand it, which `.visibilityFilter()` makes from the session.
 */
export type ServiceOperationOperation<
    OpensTransaction extends boolean,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    Return,
    PrismaWhereFilter extends object | undefined
> = (
    args:
        & ParamsObject<ParamsSchema, 'INFERRED'>
        & DataObject<DataSchema, 'INFERRED'>
        & Omit<ServiceOperationContext<OpensTransaction>, 'session'>
    , prismaWhereFilter: PrismaWhereFilter | undefined
) => Awaitable<Return>

/**
 * How an operation relates to database transactions. NONE runs on whatever client it is given.
 * OPENS opens a transaction itself, so it takes the root client and cannot be called inside a
 * transaction. RUNS_IN runs in the caller's transaction when it is in one, and in a transaction of
 * its own otherwise, for an operation of several writes that belong together. The whole operation
 * runs in it, so one with slow work, or writes that must outlive a later failure, uses OPENS and
 * opens its transaction around the writes that belong together.
 */
export type TransactionFlag = 'NONE' | 'OPENS' | 'RUNS_IN'

/** Whether an operation with the flag opens a transaction, which decides the client it takes. */
type OpensTransactionOf<Flag extends TransactionFlag> = [Flag] extends ['OPENS'] ? true : false

/**
 * Whether an operation is a read: it reads the database or another system and changes nothing, and
 * calls nothing that is not a read. Every operation and sub-operation says `read: true` or
 * `read: false`.
 *
 * A call of a read asks the local cache in force first, see {@link LocalCache}, and a call the
 * cache has an answer for is not run again: neither its authorizer nor the operation. A call is the
 * same as another when the params, the implementation params, `bypassAuth` and the session are
 * equal by value. The Prisma client is not compared, since there is one root client and a call in a
 * transaction is never remembered. The caller never sees it, and the operation is never handed the
 * cache.
 *
 * A call of anything else may write. Nothing is remembered while it runs. The local cache in force
 * where it was called, and those that one was begun inside of, give no answer again that read a
 * table it wrote, nor, once it has ended, also by throwing, one that read no table.
 *
 * Only `read: false` compiles on an operation with a data schema, or on one that opens or runs in a
 * transaction. That is all the compiler checks: whether an operation with params alone writes is
 * for its author to judge. A read that repairs what it finds broken does the repair through an
 * internal sub-operation that says `read: false`.
 */
type Read<Flag extends TransactionFlag, DataSchema extends z.ZodTypeAny | undefined> =
    [Flag, DataSchema] extends ['NONE', undefined] ? boolean : false

/**
 * The name the answers of a read are shared under across requests, in the shared cache of the
 * process, see {@link SharedCache}. It is the same in every process, so it is a literal, and no other
 * read has it: the path its operations object exports it by. Only an operation that says
 * `read: true` compiles with it. A read says it only when its answer is the same whoever asks: its
 * authorizer hands it no filter, and it calls only internal calls and other reads whose answer is the
 * same whoever asks. An operation it calls runs with the session and `bypassAuth` of whoever filled
 * the cache, so one that authorizes answers for them. Its authorizer and ownership check still run on
 * every call.
 */
type Shared<IsRead extends boolean> = [IsRead] extends [true] ? string : never

export type SubServiceOperationConfig<
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ParamsSchemaImplementationFields extends object | undefined,
    DataSchemaImplementationFields extends object | undefined,
    OperationImplementationFields extends object | undefined,
    Return,
    Flag extends TransactionFlag = 'NONE',
    PrismaWhereFilter extends object | undefined = undefined,
    IsRead extends Read<Flag, DataSchema> = Read<Flag, DataSchema>
> = {
    paramsSchema?: ((implementationFields: ParamsSchemaImplementationFields) => ParamsSchema) | undefined,
    dataSchema?: ((implementationFields: DataSchemaImplementationFields) => DataSchema) | undefined,
    transaction?: Flag,
    /**
     * Whether its internal calls are reads, and an implementation that does not say otherwise. See
     * {@link Read}.
     */
    read: IsRead,
    shared?: Shared<IsRead>,
    operation: (implementationFields: OperationImplementationFields) =>
        ServiceOperationOperation<OpensTransactionOf<Flag>, ParamsSchema, DataSchema, Return, PrismaWhereFilter>
}

export type ArgsAuthGetterAndOwnershipCheck<
    OpensTransaction extends boolean,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined
> =
    & ParamsObject<ParamsSchema, 'INFERRED'>
    & ImplementationParamsObject<ImplementationParamsSchema, 'INFERRED'>
    & DataObject<DataSchema, 'INFERRED'>
    & Pick<ServiceOperationContext<OpensTransaction>, 'prisma'>

export type AuthorizerGetter<
    OpensTransaction extends boolean,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    PrismaWhereFilter extends object | undefined
> = (
    args: ArgsAuthGetterAndOwnershipCheck<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>
) =>
        Awaitable<Authorizer<
            'USER_NOT_REQUIRED_FOR_AUTHORIZED' | 'USER_REQUIRED_FOR_AUTHORIZED', PrismaWhereFilter
        >>

export type OwnershipCheck<
    OpensTransaction extends boolean,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
> = (
    args: ArgsAuthGetterAndOwnershipCheck<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>
) => Awaitable<boolean>

/**
 * A hook an implementation may run right before the operation itself. It gets the same arguments as
 * the authorizer and the ownership check, so it can read whatever it needs - including from the
 * database - and throw to abort the call.
 *
 * Note that one should use the ownership chack check for any checks conserning if the
 * implementer service owns the resource from the sub service in question. This hook is for
 * additional checks that are not covered by the ownership check.
 */
export type BeforeRun<
    OpensTransaction extends boolean,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
> = (
    args: ArgsAuthGetterAndOwnershipCheck<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>
) => Awaitable<void>

/**
 * Runs once the operation has, for what the owning service does in response, such as refilling places.
 * It runs also on a call the shared cache answers, as the authorizer and the ownership check do.
 */
export type AfterRun<
    OpensTransaction extends boolean,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
> = (
    args: ArgsAuthGetterAndOwnershipCheck<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>
) => Awaitable<void>

/** The fields the schemas of a sub-operation are built from, required when the sub-operation takes them. */
type SchemaImplementationFieldsConfig<
    ParamsSchemaImplementationFields extends object | undefined,
    DataSchemaImplementationFields extends object | undefined,
> = {
    paramsSchemaImplementationFields?: ParamsSchemaImplementationFields
    dataSchemaImplementationFields?: DataSchemaImplementationFields
} & (ParamsSchemaImplementationFields extends undefined ?
    object
    : {
        paramsSchemaImplementationFields: ParamsSchemaImplementationFields
    }) & (DataSchemaImplementationFields extends undefined ?
        object
        : {
            dataSchemaImplementationFields: DataSchemaImplementationFields
        })

export type ServiceOperationImplementationConfigInternalCall<
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    ParamsSchemaImplementationFields extends object | undefined,
    DataSchemaImplementationFields extends object | undefined,
    OperationImplementationFields extends object | undefined,
> = {
    implementationParamsSchema?: ImplementationParamsSchema,
    operationImplementationFields?: OperationImplementationFields
} & SchemaImplementationFieldsConfig<ParamsSchemaImplementationFields, DataSchemaImplementationFields>
    & (OperationImplementationFields extends undefined ?
        object
        : {
            operationImplementationFields: OperationImplementationFields
        })

/**
 * The fields the operation of a sub-operation is built from, as a function of the call: of what the
 * implementation receives, its implementation params above all, which the operation itself never
 * sees. An event appending its name to the reason of a dot reads the name this way. Fields that are
 * the same on every call are given as the plain value instead; both land here as this function.
 */
export type OperationImplementationFieldsOf<
    OpensTransaction extends boolean,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    OperationImplementationFields extends object | undefined,
> = (
    args: ArgsAuthGetterAndOwnershipCheck<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>
) => OperationImplementationFields | Promise<OperationImplementationFields>

export type ServiceOperationImplementationConfig<
    OpensTransaction extends boolean,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ParamsSchemaImplementationFields extends object | undefined,
    DataSchemaImplementationFields extends object | undefined,
    OperationImplementationFields extends object | undefined,
    PrismaWhereFilter extends object | undefined
> = {
    implementationParamsSchema?: ImplementationParamsSchema,
    operationImplementationFields?: OperationImplementationFields | OperationImplementationFieldsOf<
        OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema, OperationImplementationFields
    >,
    authorizer: AuthorizerGetter<
        OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema, PrismaWhereFilter | undefined
    >,
    ownershipCheck: OwnershipCheck<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>,
    beforeRun?: BeforeRun<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>,
    afterRun?: AfterRun<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>,
} & SchemaImplementationFieldsConfig<ParamsSchemaImplementationFields, DataSchemaImplementationFields>
    & (OperationImplementationFields extends undefined ?
        object
        : {
            operationImplementationFields: OperationImplementationFields | OperationImplementationFieldsOf<
                OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema, OperationImplementationFields
            >
        })

/**
 * This is the type for the prisma client that is passed to the service operation.
 * It can't simply be PrismaClient because it can be usefull to use a service operation
 * inside a transaction. In that case, the prisma client is a Prisma.TransactionClient.
 * The caveat is that a Prisma.TransactionClient can't be used to open a new transaction
 * so if the service operation opens a transaction, the prisma client can only be a PrismaClient.
 *
 * The check is written as [OpensTransaction] extends [true] rather than the bare
 * OpensTransaction extends true so that it does not distribute over a union. A context that is not
 * tied to an operation gets `boolean` here, and a distributing conditional turns that
 * into PrismaClient | Prisma.TransactionClient - a union whose deeply generic method signatures tsc
 * has to reconcile at every call site, which reaches the instantiation depth limit on some models.
 * Not distributing resolves `boolean` to Prisma.TransactionClient, which is what an operation that
 * has not claimed it opens a transaction is entitled to anyway.
 */
export type PrismaPossibleTransaction<
    OpensTransaction extends boolean
> = [OpensTransaction] extends [true] ? PrismaClient : Prisma.TransactionClient

/**
 * The context a service operation is called in. Its body receives all of it but the session, which is
 * for the authorizer. See {@link ServiceOperationOperation}.
 */
export type ServiceOperationContext<OpensTransaction extends boolean = boolean> = {
    prisma: PrismaPossibleTransaction<OpensTransaction>,
    session: SessionMaybeUser,
    bypassAuth: boolean,
}

/**
 * Async local storage is used to store the context of the current service operation call.
 * All service operations called within the context of another service operation will
 * inherit the context of the parent service operation, unless explicitly overridden.
 *
 * Read more about async local storage here: https://nodejs.org/api/async_context.html
 *
 * It is one for the process, hung on `globalThis`, since the one Prisma client logs who asks with
 * the copy of this module in the runtime that made it.
 */
const contextKey = Symbol.for('omegaweb.serviceContext')
const processWide: typeof globalThis & { [contextKey]?: AsyncLocalStorage<ServiceOperationContext> } = globalThis
const asyncLocalStorage = processWide[contextKey] ??= new AsyncLocalStorage<ServiceOperationContext>()

/**
 * The names the shared reads defined with this copy of the module are kept under. A name stands for
 * one read in every process, so a second read of it, such as one a factory defines for each owner,
 * is caught where it is defined.
 */
const sharedNames = new Set<string>()


/**
 * Runs a callback with a specific service operation context.
 *
 * @param contextOverride Partial context to override the current context with.
 * @param callback The callback to run with the context.
 * @returns The return value of the callback.
 */
/**
 * Whether the client is the root one, rather than the one of an interactive transaction. Prisma
 * marks the latter with this symbol, and nothing else it exposes tells the two apart: since Prisma 7
 * the transaction client has `$transaction` too, which nests a transaction in the open one.
 */
export function isPrismaClient(prisma: PrismaClient | Prisma.TransactionClient): prisma is PrismaClient {
    return !(Symbol.for('prisma.client.transaction.scope_context') in prisma)
}

/**
 * What a caller sets of the context. Any client may be given, since it is checked against the
 * operation's transaction flag when the context is resolved.
 */
export type ServiceContextOverride = Partial<
    Omit<ServiceOperationContext, 'prisma'> & { prisma: PrismaClient | Prisma.TransactionClient }
>

export function withServiceContext<T, Flag extends TransactionFlag>(
    contextOverride: ServiceContextOverride,
    transaction: Flag | undefined,
    callback: (context: ServiceOperationContext<OpensTransactionOf<Flag>>) => T,
): T {
    const localContext = asyncLocalStorage.getStore()

    const isAppropriateClient = (
        prisma: PrismaClient | Prisma.TransactionClient
    ): prisma is PrismaPossibleTransaction<OpensTransactionOf<Flag>> =>
        transaction !== 'OPENS' || isPrismaClient(prisma)

    const prisma = contextOverride.prisma ?? localContext?.prisma ?? globalPrisma
    if (!isAppropriateClient(prisma)) {
        throw new Smorekopp(
            'SERVER ERROR',
            `Service operation is configured to open a transaction,
            but the prisma client in the context is a transaction client.`
        )
    }

    const context: ServiceOperationContext<OpensTransactionOf<Flag>> = {
        prisma,
        session: contextOverride.session ?? localContext?.session ?? Session.empty(),
        bypassAuth: contextOverride.bypassAuth ?? localContext?.bypassAuth ?? false,
    }

    return asyncLocalStorage.run(context, () => callback(context))
}


/**
 * Get the current service operation context.
 * This includes the current user/api session,
 * prisma client, and whether auth is bypassed.
 *
 * Only the log of the Prisma client reads it, and eslint refuses a static
 * import of it in every other file: the session is the authorizer's, see
 * {@link ServiceOperationOperation}.
 */
export function getContext() {
    const localContext = asyncLocalStorage.getStore()
    return localContext
}

/**
 * This is the return type of the ServiceOperation function. It contains a client function that can be used
 * to pass a specific prisma client to the service operation, and a newClient function that can be used to
 * pass the global prisma client to the service operation.
 *
 * TypeScript is smart enough to infer the behaviour of the return functons without the need to excplitly
 * type the return type of the ServiceOperation function, but it is done so for the sake of clarity.
 */
export type ServiceOperation<
    OpensTransaction extends boolean,
    Return,
    ParamsSchema extends z.ZodTypeAny | undefined = undefined,
    DataSchema extends z.ZodTypeAny | undefined = undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined = undefined,
> = {
    /**
     * Pass a specific prisma client to the service operation. Usefull when using the service operation inside a transaction.
     * @note
     * @param client
     */
    <Unsafe extends 'UNSAFE' | 'SAFE' = 'SAFE'>(
        args:
            & ServiceOperationCallArgs<Unsafe, ParamsSchema, DataSchema, ImplementationParamsSchema>
            & Partial<ServiceOperationContext<OpensTransaction>>
    ): Promise<Return>,
    paramsSchema?: ParamsSchema,
    dataSchema?: DataSchema,
    implementationParamsSchema?: ImplementationParamsSchema,
}

/**
 * Extracts the caller-facing `{ params: ... }` input type of a service operation (top-level, from
 * defineOperation, or `.implement()`-produced) - i.e. what a caller passes in to call it. Works off
 * of `paramsSchema`, which every such operation exposes as a property on itself, so it applies
 * uniformly regardless of how the operation was built.
 *
 * `paramsSchema` is an optional property, so reading it always yields `Schema | undefined` even
 * when a schema is present - the `extends undefined` check (rather than `extends z.ZodTypeAny`)
 * accounts for that; checking the other way round would make the union fail to extend
 * z.ZodTypeAny (since its `undefined` member never does) and collapse this to `never` always.
 */
export type Params<T extends { paramsSchema?: z.ZodTypeAny }> =
    T['paramsSchema'] extends undefined ? never : z.input<NonNullable<T['paramsSchema']>>

/**
 * Extracts the caller-facing `{ data: ... }` input type of a service operation. See {@link Params}.
 */
export type Data<T extends { dataSchema?: z.ZodTypeAny }> =
    T['dataSchema'] extends undefined ? never : z.input<NonNullable<T['dataSchema']>>

/**
 * Extracts the caller-facing `{ implementationParams: ... }` input type of a service operation
 * produced via `.implement()`. See {@link Params}.
 */
export type ImplementationParams<T extends { implementationParamsSchema?: z.ZodTypeAny }> =
    T['implementationParamsSchema'] extends undefined ? never : z.input<NonNullable<T['implementationParamsSchema']>>

export function defineSubOperation<
    Return,
    Flag extends TransactionFlag = 'NONE',
    ParamsSchema extends z.ZodTypeAny | undefined = undefined,
    DataSchema extends z.ZodTypeAny | undefined = undefined,
    ParamsSchemaImplementationFields extends object | undefined = undefined,
    DataSchemaImplementationFields extends object | undefined = undefined,
    OperationImplementationFields extends object | undefined = undefined,
    PrismaWhereFilter extends object | undefined = undefined,
    IsRead extends Read<Flag, DataSchema> = Read<Flag, DataSchema>
>(
    serviceOperationConfig: SubServiceOperationConfig<
        ParamsSchema,
        DataSchema,
        ParamsSchemaImplementationFields,
        DataSchemaImplementationFields,
        OperationImplementationFields,
        Return,
        Flag,
        PrismaWhereFilter,
        IsRead
    >
) {
    type OpensTransaction = OpensTransactionOf<Flag>
    if (serviceOperationConfig.shared !== undefined) holdSharedNameApart(serviceOperationConfig.shared)

    // An internal call implements the sub-operation anew each time, and the internal calls are still
    // one reader to a cache, so they share what tells a cache their answers apart from all others.
    const internalCalls = {
        answersRead: new WeakMap<Promise<unknown>, Promise<Return>>(),
    }

    type ImplementationArgs<ImplementationParamsSchema extends z.ZodTypeAny | undefined> =
        ServiceOperationImplementationConfig<
                OpensTransaction,
                ImplementationParamsSchema,
                ParamsSchema,
                DataSchema,
                ParamsSchemaImplementationFields,
                DataSchemaImplementationFields,
                OperationImplementationFields,
                PrismaWhereFilter
        > & { read?: Read<Flag, DataSchema> }

    const implementAs = <ImplementationParamsSchema extends z.ZodTypeAny | undefined = undefined>(
        implementationArgs: ImplementationArgs<ImplementationParamsSchema>,
        asInternalCall?: typeof internalCalls,
    ): ServiceOperation<OpensTransaction, Return, ParamsSchema, DataSchema, ImplementationParamsSchema> => {
        // A cache holds the answers of every operation, so it gives one back as unknown. An answer is
        // known to be this operation's by being one of those it read.
        const answersRead = asInternalCall?.answersRead ?? new WeakMap<Promise<unknown>, Promise<Return>>()
        let warnedOfCallWithoutKey = false
        // The rule of the type, asked again at run time: a `read: true` that got past the compiler would
        // otherwise take a write out of its transaction, or answer one call's data with another's.
        // The implementation decides, and the sub-operation where the implementation says nothing.
        // Whoever makes an internal call does not, also when it got past the compiler.
        const said = asInternalCall ? undefined : implementationArgs.read
        const isRead = (said ?? serviceOperationConfig.read) === true
            && !serviceOperationConfig.dataSchema
            && (serviceOperationConfig.transaction ?? 'NONE') === 'NONE'
        const sharedAs = isRead ? serviceOperationConfig.shared : undefined

        const expectedArgsArePresent = (
            args: ServiceOperationExecuteArgs<'UNSAFE', ParamsSchema, DataSchema, ImplementationParamsSchema>
        ): args is ServiceOperationExecuteArgs<'SAFE', ParamsSchema, DataSchema, ImplementationParamsSchema> => {
            const paramsMatch = Boolean(args.params) === Boolean(serviceOperationConfig.paramsSchema)
            const dataMatches = Boolean(args.data) === Boolean(serviceOperationConfig.dataSchema)
            // Boolean-truthiness can't be used here like it is for params/data above: an
            // implementationParamsSchema of z.undefined() is a valid, truthy schema whose only
            // correct value is the falsy `undefined` - so this checks against the schema's actual
            // parse outcome instead of comparing truthiness of the schema and the value.
            const implementationParamsMatch = implementationArgs.implementationParamsSchema
                ? implementationArgs.implementationParamsSchema.safeParse(args.implementationParams).success
                : args.implementationParams === undefined
            return paramsMatch && dataMatches && implementationParamsMatch
        }

        const executeOperation = async ({
            implementationParams, params, data, ...context
        }:
            & ServiceOperationExecuteArgs<'UNSAFE', ParamsSchema, DataSchema, ImplementationParamsSchema>
            & Partial<ServiceOperationContext<OpensTransaction>>
        ): Promise<Return> => {
            const args = {
                implementationParams,
                params,
                data,
            }

            if (args.params) {
                if (!serviceOperationConfig.paramsSchema) {
                    throw new Smorekopp(
                        'BAD PARAMETERS', 'Service operation recieved params, but has no params schema.'
                    )
                }
                const paramsSchema = serviceOperationConfig.paramsSchema(
                    implementationArgs.paramsSchemaImplementationFields!
                )
                if (!paramsSchema) {
                    throw new Smorekopp(
                        'BAD PARAMETERS', 'Service operation recieved params, but has no params schema.'
                    )
                }
                const paramsParse = paramsSchema.safeParse(args.params)

                if (!paramsParse.success) {
                    // The issues travel with the error, as the data's do, so a route or an action can say which parameter.
                    logger.debug('Service operation params failed validation.', { paramsParse })
                    throw new ParseError(paramsParse, 'params')
                }

                args.params = paramsParse.data
            }
            if (args.data) {
                if (!serviceOperationConfig.dataSchema) {
                    throw new Smorekopp(
                        'BAD PARAMETERS', 'Service operation recieved data, but has no data schema. 1'
                    )
                }
                const dataSchema = serviceOperationConfig.dataSchema(
                    implementationArgs.dataSchemaImplementationFields!
                )
                if (!dataSchema) {
                    throw new Smorekopp(
                        'BAD PARAMETERS', 'Service operation recieved data, but has no data schema. 2'
                    )
                }
                const dataParse = zfd.formData(dataSchema).safeParse(args.data)
                if (!dataParse.success) {
                    if (process.env.NODE_ENV !== 'test') {
                        logger.debug('Service operation data failed validation.', { dataParse })
                    }
                    throw new ParseError(dataParse, 'data')
                }
                args.data = dataParse.data
            }

            if (args.implementationParams) {
                if (!implementationArgs.implementationParamsSchema) {
                    throw new Smorekopp(
                        'BAD PARAMETERS',
                        'Service operation recieved implementation params, but has no implementation params schema.'
                    )
                }
                const implementationParamsSchema = implementationArgs.implementationParamsSchema
                const implementationParamsParse = implementationParamsSchema.safeParse(
                    args.implementationParams
                )
                if (!implementationParamsParse.success) {
                    // The issues travel with the error, as the data's do.
                    logger.info('Service operation implementation params failed validation.', { implementationParamsParse })
                    throw new ParseError(implementationParamsParse, 'params')
                }
                args.implementationParams = implementationParamsParse.data
            }

            if (!expectedArgsArePresent(args)) {
                throw new Smorekopp(
                    'SERVER ERROR',
                    'Service operation recieved invalid arguments.'
                )
            }

            const implementedWith = [
                implementationArgs.paramsSchemaImplementationFields,
                implementationArgs.dataSchemaImplementationFields,
                implementationArgs.operationImplementationFields,
            ]
            // What tells the answer of this call from those of other calls, whoever asks. Internal calls
            // share a reader, so what each is implemented with tells them apart.
            const whatIsAsked = [args.params, args.implementationParams, asInternalCall && implementedWith]

            const run = async (
                { prisma, bypassAuth, session }: ServiceOperationContext<OpensTransaction>
            ): Promise<Return> => {
                // Then, authorize user.
                // This has to be done after the validation because the
                // authorizer might use the data to authorize the user.
                const prismaWhereFilter: PrismaWhereFilter | undefined = await (async () => {
                    if (!bypassAuth) {
                        if (!implementationArgs.authorizer) {
                            throw new Smorekopp(
                                'UNAUTHENTICATED',
                                'This service operation is not externally callable.'
                            )
                        }

                        const authorizer = await prismaErrorWrapper(
                            () => implementationArgs.authorizer({ ...args, prisma })
                        )
                        const authResult = authorizer.auth(session)

                        if (!authResult.authorized) {
                            throw new Smorekopp(authResult.failureStatus, authResult.getErrorMessage)
                        }

                        return authResult.prismaWhereFilter
                    }
                    return undefined
                })()

                const ownershipCheckResult = await prismaErrorWrapper(
                    () => implementationArgs.ownershipCheck({
                        ...args,
                        prisma,
                    })
                )
                if (!ownershipCheckResult) {
                    throw new Smorekopp('DISSALLOWED', `
                        This resource cannot be accessed through this implementation
                        as the resource implementing this resource does not own it.
                    `)
                }

                await prismaErrorWrapper(
                    () => implementationArgs.beforeRun?.({
                        ...args,
                        prisma,
                    })
                )

                // Given as a plain value or as a function of the call: made the one shape here. No
                // field type is a function itself, so typeof tells the two apart.
                const fieldsOf = (
                    typeof implementationArgs.operationImplementationFields === 'function'
                        ? implementationArgs.operationImplementationFields
                        : () => implementationArgs.operationImplementationFields
                ) as OperationImplementationFieldsOf<
                    OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema, OperationImplementationFields
                >
                const answer = async () => {
                    const operationImplementationFields = await prismaErrorWrapper(() => fieldsOf({ ...args, prisma }))

                    return await prismaErrorWrapper(() =>
                        serviceOperationConfig.operation(
                            operationImplementationFields
                        )({ ...args, prisma, bypassAuth }, prismaWhereFilter)
                    )
                }

                // The answer is filled with no local cache asked, since the request's may answer a nested read
                // from before a write another request has made, and the shared answer outlives the request.
                const answerShared = async (sharedCache: SharedCache, name: string, sharedKey: string) => {
                    const kept = await sharedCache.remember(
                        name, sharedKey, async () => SharedAnswer.of(await LocalCache.withNone(answer))
                    )
                    return kept.given()
                }

                // Asked after the authorizer, so its key holds no session. What is read in a transaction
                // may be what was just written in it. The answer is the read's, whichever implementation
                // or internal call asks, so what it is implemented with is in the key.
                const sharedCache = sharedAs && prismaWhereFilter === undefined && isPrismaClient(prisma)
                    ? SharedCache.inForce()
                    : undefined
                const sharedKey = sharedCache && localCacheKey([args.params, args.implementationParams, implementedWith])
                const result = sharedAs && sharedCache && sharedKey !== undefined
                    ? await answerShared(sharedCache, sharedAs, sharedKey)
                    : await answer()
                await prismaErrorWrapper(() => implementationArgs.afterRun?.({ ...args, prisma }))
                return result
            }

            const runOrRemembered = (resolved: ServiceOperationContext<OpensTransaction>): Promise<Return> => {
                const key = localCacheKey([whatIsAsked, resolved.bypassAuth, sessionFields(resolved.session)])
                if (key === undefined) {
                    if (!warnedOfCallWithoutKey) {
                        warnedOfCallWithoutKey = true
                        logger.warn(
                            'A service operation that is a read was called with params that cannot be compared by value, '
                            + 'such as a Set or a class instance, so its calls are not remembered.',
                            {
                                params: fieldsWithoutKey(args.params),
                                implementationParams: fieldsWithoutKey(args.implementationParams),
                            }
                        )
                    }
                    return run(resolved)
                }

                // What is read in a transaction may be what was just written in it.
                const cache = isPrismaClient(resolved.prisma) ? LocalCache.inForce() : undefined
                if (!cache) {
                    // Watched all the same, so the read that asked for it knows what it read, also that it read no table.
                    const { result, seen } = watchTablesRead(() => run(resolved))
                    return result.finally(() => addSeenByAnAnswer(seen))
                }

                const kept = cache.remember(asInternalCall ?? executeOperation, key, () => {
                    const answer = run(resolved)
                    answersRead.set(answer, answer)
                    return answer
                })
                const answer = answersRead.get(kept)
                if (!answer) {
                    throw new Smorekopp('SERVER ERROR', 'The local cache answered with what the operation never read.')
                }
                return answer
            }

            // The context is resolved first, so the operation joins the caller's transaction when it is in one.
            if (isRead) return withServiceContext(context, serviceOperationConfig.transaction, runOrRemembered)

            // What is not a read may write. So nothing is remembered or shared while it runs. The cache in
            // force where it was called hears from the Prisma client of every table it writes, and here
            // that it has ended, since it may have written what no table shows.
            const cacheToTell = LocalCache.inForce()
            try {
                return await withNoCacheAsked(() => withServiceContext(
                    context,
                    serviceOperationConfig.transaction,
                    resolved => {
                        if (serviceOperationConfig.transaction !== 'RUNS_IN' || !isPrismaClient(resolved.prisma)) {
                            return run(resolved)
                        }
                        return prismaErrorWrapper(() => resolved.prisma.$transaction(tx => withServiceContext(
                            { prisma: tx },
                            serviceOperationConfig.transaction,
                            run,
                        )))
                    }
                ))
            } finally {
                cacheToTell?.notAReadEnded()
            }
        }

        executeOperation.paramsSchema = serviceOperationConfig.paramsSchema
            ? serviceOperationConfig.paramsSchema(implementationArgs.paramsSchemaImplementationFields!)
            : undefined
        executeOperation.dataSchema = serviceOperationConfig.dataSchema
            ? serviceOperationConfig.dataSchema(implementationArgs.dataSchemaImplementationFields!)
            : undefined
        executeOperation.implementationParamsSchema = implementationArgs.implementationParamsSchema

        return executeOperation
    }

    const implement = <ImplementationParamsSchema extends z.ZodTypeAny | undefined = undefined>(
        implementationArgs: ImplementationArgs<ImplementationParamsSchema>
    ) => implementAs(implementationArgs)

    return {
        /** As declared, so a type can tell the operations apart by it. */
        transaction: serviceOperationConfig.transaction,
        implement,
        /**
         * Implements the sub-operation right away with require-nothing authorizer and "no" ownership check.
         * It is a read when the sub-operation says so where it is defined.
         */
        internalCall: (
            args:
                & ServiceOperationImplementationConfigInternalCall<
                    undefined,
                    ParamsSchemaImplementationFields,
                    DataSchemaImplementationFields,
                    OperationImplementationFields
                >
                & ServiceOperationExecuteArgs<'SAFE', ParamsSchema, DataSchema, undefined>
                & Partial<ServiceOperationContext<OpensTransaction>>
                & { read?: never }
        ) => implementAs({
            ...args,
            authorizer: () => Require.nothing(),
            ownershipCheck: () => true,
        }, internalCalls)(args),
    }
}

export function defineOperation<
    Flag extends TransactionFlag = 'NONE',
    Return = unknown,
    ParamsSchema extends z.ZodTypeAny | undefined = undefined,
    DataSchema extends z.ZodTypeAny | undefined = undefined,
    PrismaWhereFilter extends object | undefined = undefined,
    IsRead extends Read<Flag, DataSchema> = Read<Flag, DataSchema>
>({ paramsSchema, dataSchema, transaction, read, shared, authorizer, operation }: {
    paramsSchema?: ParamsSchema,
    dataSchema?: DataSchema,
    transaction?: Flag,
    read: IsRead,
    shared?: Shared<IsRead>,
    authorizer: AuthorizerGetter<
        OpensTransactionOf<Flag>, ParamsSchema, DataSchema, undefined, PrismaWhereFilter | undefined
    >,
    operation: ServiceOperationOperation<OpensTransactionOf<Flag>, ParamsSchema, DataSchema, Return, PrismaWhereFilter>
}): ServiceOperation<OpensTransactionOf<Flag>, Return, ParamsSchema, DataSchema, undefined> {
    return defineSubOperation<
        Return,
        Flag,
        ParamsSchema,
        DataSchema,
        undefined,
        undefined,
        undefined,
        PrismaWhereFilter,
        IsRead
    >({
        transaction,
        read,
        shared,
        operation: () => operation,
        paramsSchema: paramsSchema !== undefined ? () => paramsSchema : undefined,
        dataSchema: dataSchema !== undefined ? () => dataSchema : undefined,
    }).implement({
        authorizer,
        ownershipCheck: () => true,
        implementationParamsSchema: undefined,
        dataSchemaImplementationFields: undefined,
        paramsSchemaImplementationFields: undefined,
        operationImplementationFields: undefined,
    })
}

export type SubServiceOperation<
    Return,
    Flag extends TransactionFlag = 'NONE',
    ParamsSchema extends z.ZodTypeAny | undefined = undefined,
    DataSchema extends z.ZodTypeAny | undefined = undefined,
    ParamsSchemaImplementationFields extends object | undefined = undefined,
    DataSchemaImplementationFields extends object | undefined = undefined,
    OperationImplementationFields extends object | undefined = undefined,
> = ReturnType<typeof defineSubOperation<
    Return,
    Flag,
    ParamsSchema,
    DataSchema,
    ParamsSchemaImplementationFields,
    DataSchemaImplementationFields,
    OperationImplementationFields
>>

/**
 * Every field of a session, for the key of a call that is remembered. An answer holds what an authorizer
 * decided for one session, so it is given only to a session that is equal to it by value. The type
 * keeps a field added to any kind of session out of the build until it is in the key.
 */
function sessionFields(session: SessionMaybeUser): Record<KeysOfUnion<SessionMaybeUser>, unknown> {
    return {
        user: session.user,
        companyUser: session.companyUser,
        permissions: session.permissions,
        memberships: session.memberships,
        apiKeyId: session.apiKeyId,
    }
}

/** Runs the callback with neither a local nor the shared cache asked. What it writes is still told to both. */
function withNoCacheAsked<Result>(callback: () => Result): Result {
    return LocalCache.withNone(() => SharedCache.withNone(callback))
}

/** The names of the fields of params that have no key, for the warning that says which to look at. */
function fieldsWithoutKey(params: unknown): string[] {
    if (typeof params !== 'object' || params === null) return []
    return Object.entries(params).filter(([, field]) => localCacheKey(field) === undefined).map(([name]) => name)
}

/**
 * The Prisma errors an operation may run into, and what each means to the user. The message ends
 * up as a general error in the form that was submitted, so it says what the user can do about it
 * rather than what the database objected to. Any code not listed here is an unknown error.
 */
const prismaErrorCodes: Record<string, [ServiceErrorCode, string]> = {
    // What was sent in
    P2000: ['BAD DATA', 'En av verdiene er for lang.'],
    P2002: ['DUPLICATE', 'Dette finnes allerede.'],
    P2003: ['BAD PARAMETERS', 'Det du viser til finnes ikke, eller noe annet avhenger av det.'],
    P2011: ['BAD DATA', 'Et påkrevd felt mangler.'],
    P2020: ['BAD DATA', 'En av verdiene er utenfor gyldig område.'],
    // What was looked up
    P2001: ['NOT FOUND', 'Fant ikke ressursen.'],
    P2015: ['NOT FOUND', 'Fant ikke det som skulle kobles til.'],
    P2018: ['NOT FOUND', 'Fant ikke det som skulle kobles til.'],
    P2025: ['NOT FOUND', 'Fant ikke ressursen.'],
    // Passing trouble on the database side, where trying again is the right response
    P2024: ['SERVER ERROR', 'Databasen svarte ikke i tide. Prøv igjen.'],
    P2028: ['SERVER ERROR', 'Operasjonen tok for lang tid. Prøv igjen.'],
    P2034: ['SERVER ERROR', 'Noen andre endret det samme samtidig. Prøv igjen.'],
}

/**
 * Runs one step of an operation and turns whatever it throws into a service error: a known Prisma
 * error becomes the service error it stands for (a unique violation is a DUPLICATE, a missing row
 * NOT FOUND), a service error passes through, and anything else is an UNKNOWN ERROR. So everything
 * an operation throws is a Smorekopp, which is what `makeAction` relies on.
 */
async function prismaErrorWrapper<Result>(call: () => Awaitable<Result>): Promise<Result> {
    try {
        return await call()
    } catch (error) {
        if (error instanceof Smorekopp) throw error

        if (!(error instanceof PrismaClientKnownRequestError)) {
            logger.error('Unknown error:', error)
            throw new ServiceError('UNKNOWN ERROR', 'En ukjent feil oppstod.')
        }

        const mapped = prismaErrorCodes[error.code]
        if (!mapped) {
            logger.error('Unknown prisma error:', error)
            throw new ServiceError('UNKNOWN ERROR', 'En ukjent databasefeil oppstod.')
        }

        // A missing row while seeding is expected - upsert() reads before it creates - and the tests
        // provoke these errors on purpose, so neither is logged.
        const expectedSeedNotFound = process.env.SEED === 'true' && error.code === 'P2025'
        if (process.env.NODE_ENV !== 'test' && !expectedSeedNotFound) {
            logger.error(error)
        }
        throw new ServiceError(mapped[0], mapped[1])
    }
}

/**
 * Refused in a test run, which defines every operation once. Elsewhere it is only said: Next defines
 * a module anew when it reloads it in development, and a build may hold a module in more than one
 * chunk, so a name can be defined again by the same read, and a guard must not stop the site.
 */
function holdSharedNameApart(name: string) {
    if (sharedNames.has(name)) {
        const message = `Two shared reads are named ${name}, so each would be given the other's answers.`
        if (process.env.NODE_ENV === 'test') throw new Error(message)
        if (process.env.NODE_ENV === 'production') logger.error(message)
    }
    sharedNames.add(name)
}
