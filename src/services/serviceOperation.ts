import '@ow-server-only'
import { ParseError, ServiceError, Smorekopp } from './error'
import { parseData } from './parseData'
import { actOf, runOnce } from './retryGuard'
import { prisma as globalPrisma } from '@/prisma-pn-client-instance'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import logger from '@/lib/logger'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import { AsyncLocalStorage } from 'async_hooks'
import type { ServiceErrorCode } from './error'
import type {
    ContractEntry,
    Fingerprintable,
    GuardedResultSchema,
    Implementing,
    ImplementingNothing,
    Marked,
    RetryGuarded,
    AnyEntryAuthorizer,
    EntryAuthorizerData,
    SubContractEntry,
} from './serviceContract'
import type { RetryGuard } from './retryGuard'
import type { Authorizer } from '@/auth/authorizer/Authorizer'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { z } from 'zod'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Prisma, PrismaClient } from '@/prisma-generated-pn-client'
import type { Awaitable } from '@/lib/awaitable'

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
            /** The key the caller made for the act, which only an action and a route pass on. */
            retryKey?: unknown,
        } : (
            & ParamsObject<ParamsSchema, 'INPUT'>
            & ImplementationParamsObject<ImplementationParamsSchema, 'INPUT'>
            & DataObject<DataSchema, 'INPUT'>
        )
    )

/**
 * The body of an operation. It is not handed the session: who is asking is the authorizer's to judge.
 * A body that needs to know of the caller, such as a user's id, takes it as a param, and the authorizer
 * checks it against the session, as `Require.userId()` does. So a body sees nothing of who asks but the
 * filter its authorizer may hand it, which `.visibilityFilter()` makes from the session. The body of an
 * operation that is no read is also handed `caller`, which it cannot open, see {@link Caller}.
 */
export type ServiceOperationOperation<
    OpensTransaction extends boolean,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    Return,
    PrismaWhereFilter extends object | undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined = undefined,
    IsRead extends boolean = boolean,
> = (
    args:
        & ParamsObject<ParamsSchema, 'INFERRED'>
        & DataObject<DataSchema, 'INFERRED'>
        & ImplementationParamsObject<ImplementationParamsSchema, 'INFERRED'>
        & Handed<OpensTransaction, IsRead>
    , prismaWhereFilter: PrismaWhereFilter | undefined
) => Awaitable<Return>

/** What a body is handed beside its arguments: the client, and `caller` where its operation says `read: false`. */
type Handed<OpensTransaction extends boolean, IsRead extends boolean> = [IsRead] extends [false]
    ? { prisma: PrismaPossibleTransaction<OpensTransaction>, caller: Caller }
    : { prisma: PrismaPossibleTransaction<OpensTransaction> }

/**
 * `read` with the body it decides, for either answer. The definers take the one their `read` says, which
 * types the body, and the operation is made from this, which says by `read` what a body may be handed.
 */
type BodyOfEither<
    OpensTransaction extends boolean,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    Return,
    PrismaWhereFilter extends object | undefined,
> =
    | {
        read: true,
        operation: ServiceOperationOperation<
            OpensTransaction, ParamsSchema, DataSchema, Return, PrismaWhereFilter, undefined, true
        >,
    }
    | {
        read: false,
        operation: ServiceOperationOperation<
            OpensTransaction, ParamsSchema, DataSchema, Return, PrismaWhereFilter, undefined, false
        >,
    }

/**
 * Refuses `read: true` where the entry takes data or the operation says anything of a transaction but
 * `'NONE'`, since such a one writes.
 */
type NoReadThatWrites<
    IsRead extends boolean,
    Flag extends TransactionFlag,
    DataSchema extends z.ZodTypeAny | undefined,
> = [IsRead] extends [false] ? unknown : [Flag, DataSchema] extends ['NONE', undefined] ? unknown : { read: false }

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
type OpensTransactionOf<Flag extends TransactionFlag> = 'OPENS' extends Flag ? true : false

/** What `subOperationParts` makes an operation from: an entry's schemas, its flag and its body with its `read`. */
type OperationParts<
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    Return,
    Flag extends TransactionFlag,
    PrismaWhereFilter extends object | undefined,
> = {
    paramsSchema: ParamsSchema,
    dataSchema: DataSchema,
    transaction?: Flag,
    body: BodyOfEither<OpensTransactionOf<Flag>, ParamsSchema, DataSchema, Return, PrismaWhereFilter>,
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

/** What an implementation gives, so that generic code can hand one on. */
type ImplementationParts<
    OpensTransaction extends boolean,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    PrismaWhereFilter extends object | undefined
> = {
    implementationParamsSchema?: ImplementationParamsSchema,
    authorizer: AuthorizerGetter<
        OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema, PrismaWhereFilter | undefined
    >,
    ownershipCheck: OwnershipCheck<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>,
    beforeRun?: BeforeRun<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>,
}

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
    /** Null in an internal call, which no authorizer judges. */
    session: SessionMaybeUser | null,
}

/** Whom a call is judged for: a session, or no one where it is an internal call. */
type CalledFor = ServiceOperationContext['session']

const callerMark: unique symbol = Symbol('caller')

/**
 * Whom an operation was called for, handed to the body of one that is no read, only to hand on. A call the
 * body gives it to, `fooOperations.bar({ params, caller })`, is judged by bar's own authorizer for the session
 * the body's operation was entered with, and by none where that was an internal call. It holds nothing, and
 * no other file can make one or tell whom one stands for.
 */
export type Caller = { readonly [callerMark]: true }

const calledForOfCaller = new WeakMap<Caller, CalledFor>()

function callerStandingFor(calledFor: CalledFor): Caller {
    const caller: Caller = { [callerMark]: true }
    calledForOfCaller.set(caller, calledFor)
    return caller
}

function calledForOf(caller: Caller): CalledFor {
    const calledFor = calledForOfCaller.get(caller)
    if (calledFor === undefined) throw new Smorekopp('SERVER ERROR', 'A call was handed a caller that no operation made.')
    return calledFor
}

/**
 * What a call says beside its arguments: the client, and whom it is made for. A body hands on the `caller`
 * it was handed, and never beside a session.
 */
type CallContext<OpensTransaction extends boolean> =
    & Partial<Pick<ServiceOperationContext<OpensTransaction>, 'prisma'>>
    & (
        | { caller: Caller, session?: undefined }
        | { caller?: undefined, session?: SessionMaybeUser }
    )

/** What an internal call says beside its arguments: the client alone. */
type InternalCallContext<OpensTransaction extends boolean> =
    Partial<Pick<ServiceOperationContext<OpensTransaction>, 'prisma'>>

/**
 * Async local storage is used to store the context of the current service operation call.
 * All service operations called within the context of another service operation will
 * inherit the context of the parent service operation, unless explicitly overridden.
 *
 * Read more about async local storage here: https://nodejs.org/api/async_context.html
 */
const asyncLocalStorage = new AsyncLocalStorage<ServiceOperationContext>()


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

    const inheritedSession = localContext ? localContext.session : Session.empty()
    const context: ServiceOperationContext<OpensTransactionOf<Flag>> = {
        prisma,
        session: contextOverride.session === undefined ? inheritedSession : contextOverride.session,
    }

    return asyncLocalStorage.run(context, () => callback(context))
}


/**
 * Get the current service operation context.
 * This includes the current user/api session, null in an internal call,
 * and the prisma client.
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
            & ServiceOperationExecuteArgs<Unsafe, ParamsSchema, DataSchema, ImplementationParamsSchema>
            & CallContext<OpensTransaction>
    ): Promise<Return>,
    /**
     * The operation for server code that has itself decided who may: its authorizer is not run. An owner's
     * implementation of a sub-operation still runs its ownership check and `beforeRun`.
     */
    internalCall: (
        args:
            & ServiceOperationExecuteArgs<'SAFE', ParamsSchema, DataSchema, ImplementationParamsSchema>
            & InternalCallContext<OpensTransaction>
    ) => Promise<Return>,
    paramsSchema?: ParamsSchema,
    dataSchema?: DataSchema,
    implementationParamsSchema?: ImplementationParamsSchema,
    /** Whether the operation runs an act once for each key, so that an action refuses a call without one. */
    retryGuard?: boolean,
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

/**
 * The sub-operation of a sub-contract's entry, with the entry's schemas, returning what the entry
 * says it returns. An owner implements it from the entry of its own contract that implements this
 * one.
 */
export function defineSubOperation<
    SubMark,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    Result,
    Return extends Result,
    EntryFlag extends TransactionFlag = 'NONE',
    PrismaWhereFilter extends object | undefined = undefined,
    OwnerParamsSchema extends z.ZodTypeAny | undefined = undefined,
    IsRead extends boolean = boolean,
>(
    entry: SubContractEntry<SubMark, ParamsSchema, DataSchema, Result>,
    implementation: SubEntryImplementation<
        EntryFlag, ParamsSchema, DataSchema, Return, PrismaWhereFilter, OwnerParamsSchema, IsRead
    > & NoReadThatWrites<IsRead, EntryFlag, DataSchema>,
): SubOperationOfEntry<SubMark, Return, EntryFlag, ParamsSchema, DataSchema, PrismaWhereFilter, OwnerParamsSchema>

export function defineSubOperation<
    Return,
    Flag extends TransactionFlag,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    PrismaWhereFilter extends object | undefined,
>(
    entry: SubContractEntry<unknown, ParamsSchema, DataSchema>,
    implementation: SubEntryImplementationOfEither<Flag, ParamsSchema, DataSchema, Return, PrismaWhereFilter>,
) {
    return subOperationOfEntry(entry, implementation)
}

type SubEntryImplementation<
    Flag extends TransactionFlag,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    Return,
    PrismaWhereFilter extends object | undefined,
    OwnerParamsSchema extends z.ZodTypeAny | undefined,
    IsRead extends boolean,
> = {
    /** As an operation says it, see {@link EntryImplementation}. */
    read: IsRead,
    /** `'OPENS'` leaves the sub-operation no `implement`, since an owner's operation may be called inside a transaction. */
    transaction?: Flag,
    /**
     * The owner's implementation params, for a body that finds its row through the owner. Read for
     * its type alone: the owner's own schema parses. Only an owner's entry whose schema is of this
     * type implements it, and its `internalCall` takes no argument the compiler accepts, since it has
     * no owner's params to hand it.
     */
    implementationParams?: OwnerParamsSchema,
    /**
     * The filter is the one an owner's authorizer hands it, which `implement(ownerEntry, …)` holds each
     * owner to.
     */
    operation: ServiceOperationOperation<
        OpensTransactionOf<Flag>, ParamsSchema, DataSchema, Return, PrismaWhereFilter, OwnerParamsSchema, IsRead
    >,
}

type SubEntryImplementationOfEither<
    Flag extends TransactionFlag,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    Return,
    PrismaWhereFilter extends object | undefined,
> =
    & { transaction?: Flag }
    & BodyOfEither<OpensTransactionOf<Flag>, ParamsSchema, DataSchema, Return, PrismaWhereFilter>

/** Any owner's implementation params when the body reads none, and else the schema it reads. */
type OwnerParamsBound<OwnerParamsSchema extends z.ZodTypeAny | undefined> =
    [OwnerParamsSchema] extends [undefined] ? z.ZodTypeAny | undefined : OwnerParamsSchema

/** Refuses what hands a body no owner's implementation params when it reads them: `internalCall`. */
type ReadingNoOwnerParams<OwnerParamsSchema extends z.ZodTypeAny | undefined> =
    [OwnerParamsSchema] extends [undefined] ? unknown : never

/**
 * What an owner gives to implement a sub-operation from its entry. The schemas and the authorizer are
 * the entry's, and `authorizerData` is as for a plain operation, with the implementation params.
 * `beforeRun` runs after the authorizer and the ownership check.
 */
type OwnerImplementation<
    OpensTransaction extends boolean,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    EntryAuthorizer extends AnyEntryAuthorizer,
> = {
    ownershipCheck: OwnershipCheck<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>,
    beforeRun?: BeforeRun<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>,
} & AuthorizerDataConfig<ParamsSchema, DataSchema, EntryAuthorizer, OpensTransaction, ImplementationParamsSchema>

type SubOperationOfEntry<
    SubMark,
    Return,
    Flag extends TransactionFlag,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    PrismaWhereFilter extends object | undefined,
    OwnerParamsSchema extends z.ZodTypeAny | undefined,
> = OpeningNoImplement<
    Flag,
    ReturnType<typeof subOperationOfEntry<
        SubMark, Flag, ParamsSchema, DataSchema, Return, PrismaWhereFilter, OwnerParamsSchema
    >>
>

/** An operation that opens its own transaction cannot be an owner's, which may be called inside one. */
type OpeningNoImplement<Flag extends TransactionFlag, SubOperation> =
    'OPENS' extends Flag ? Omit<SubOperation, 'implement'> : SubOperation

/**
 * The body is typed here as one that reads no implementation params, as `subOperationParts` takes
 * it, and the overload of `defineSubOperation` takes one that reads the owner's. Each call hands it
 * those of the caller, parsed by the caller's schema, so `OwnerParamsSchema` lets only an owner's
 * entry whose schema is of that type implement it.
 */
function subOperationOfEntry<
    SubMark,
    Flag extends TransactionFlag,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    Return,
    PrismaWhereFilter extends object | undefined,
    OwnerParamsSchema extends z.ZodTypeAny | undefined = undefined,
>(
    entry: SubContractEntry<SubMark, ParamsSchema, DataSchema>,
    subImplementation: SubEntryImplementationOfEither<Flag, ParamsSchema, DataSchema, Return, PrismaWhereFilter>,
) {
    const { params: paramsSchema, data: dataSchema } = entry
    const parts = subOperationParts<Return, Flag, ParamsSchema, DataSchema, PrismaWhereFilter>({
        transaction: subImplementation.transaction,
        body: subImplementation,
        paramsSchema,
        dataSchema,
    })

    /**
     * From the owner's entry, which implements this sub-entry. The operation runs the entry's authorizer. An owner's entry
     * that asks for the retry guard holds the sub-operation as `defineOperation` holds its body.
     */
    function implement<
        Mark,
        EntryAuthorizer extends AnyEntryAuthorizer,
        ImplementationParamsSchema extends OwnerParamsBound<OwnerParamsSchema>,
        ResultSchema extends GuardedResultSchema | undefined = undefined,
    >(
        entry:
            & ContractEntry<Mark, ParamsSchema, DataSchema, EntryAuthorizer, ImplementationParamsSchema>
            & Implementing<SubMark>
            & HandingFilter<EntryAuthorizer, PrismaWhereFilter>
            & { readonly result?: ResultSchema }
            & GuardableBy<ResultSchema, Flag, Return, DataSchema>,
        implementation: OwnerImplementation<
            OpensTransactionOf<Flag>, ParamsSchema, DataSchema, ImplementationParamsSchema, EntryAuthorizer
        >,
    ): ServiceOperation<
        OpensTransactionOf<Flag>, GivenBy<ResultSchema, Return>, ParamsSchema, DataSchema, ImplementationParamsSchema
    >
        & Marked<Mark>
        & GuardOf<ResultSchema>
    function implement<
        EntryAuthorizer extends AnyEntryAuthorizer,
        ImplementationParamsSchema extends z.ZodTypeAny | undefined,
        Given,
    >(
        ownerEntry:
            & ContractEntry<unknown, ParamsSchema, DataSchema, EntryAuthorizer, ImplementationParamsSchema>
            & GuardedBy<Given>,
        implementation: OwnerImplementation<
            OpensTransactionOf<Flag>, ParamsSchema, DataSchema, ImplementationParamsSchema, EntryAuthorizer
        >,
    ) {
        const { authorizerData, ownershipCheck, beforeRun } = implementation
        return parts.implement<ImplementationParamsSchema, Given>({
            retryGuard: retryGuardOf(ownerEntry),
            implementationParamsSchema: ownerEntry.implementationParams,
            authorizer: async args => ownerEntry.authorizer.data(authorizerData ? await authorizerData(args) : {}),
            ownershipCheck,
            beforeRun,
        })
    }

    const internalCall: (
        args: Parameters<typeof parts.internalCall>[0] & ReadingNoOwnerParams<OwnerParamsSchema>
    ) => Promise<Return> = parts.internalCall

    return { transaction: parts.transaction, implement, internalCall }
}

/**
 * Refuses an owner's entry whose authorizer hands another filter than the one the operation reads, or
 * none where it reads one. An operation that reads none is not checked, so a factory generic in
 * its owner's authorizer needs no proof of it.
 */
export type HandingFilter<EntryAuthorizer extends AnyEntryAuthorizer, PrismaWhereFilter extends object | undefined> =
    [PrismaWhereFilter] extends [undefined] ? unknown
        : [AuthorizerFilter<EntryAuthorizer>] extends [PrismaWhereFilter] ? unknown
            : { readonly authorizer: never }

/**
 * What an entry that asks for the retry guard holds its operation to: `'RUNS_IN'`, so the key is kept in the
 * transaction of the act, a result its schema takes, which is kept as it is given, and data of plain data, which the
 * key is held to. An entry that does not ask is held to nothing.
 */
type GuardableBy<
    ResultSchema extends GuardedResultSchema | undefined,
    Flag,
    Return,
    DataSchema extends z.ZodTypeAny | undefined,
> =
    [ResultSchema] extends [GuardedResultSchema]
        ? & ([Flag] extends ['RUNS_IN'] ? unknown : { readonly retryGuardNeedsRunsIn: never })
            & ([Return] extends [z.infer<ResultSchema>] ? unknown : { readonly retryGuardNeedsWhatTheResultSays: never })
            & GuardedData<DataSchema>
        : unknown

type ResultBound<ResultSchema extends GuardedResultSchema | undefined> =
    [ResultSchema] extends [GuardedResultSchema] ? z.infer<ResultSchema> : unknown

type GivenBy<ResultSchema extends GuardedResultSchema | undefined, Return> =
    [ResultSchema] extends [GuardedResultSchema] ? z.infer<ResultSchema> : Return

type GuardOf<ResultSchema extends GuardedResultSchema | undefined> =
    [ResultSchema] extends [GuardedResultSchema] ? RetryGuarded : unknown

type FlagFor<ResultSchema extends GuardedResultSchema | undefined> =
    [ResultSchema] extends [GuardedResultSchema] ? { transaction: 'RUNS_IN' } : unknown

type DataFor<ResultSchema extends GuardedResultSchema | undefined, DataSchema extends z.ZodTypeAny | undefined> =
    [ResultSchema] extends [GuardedResultSchema] ? GuardedData<DataSchema> : unknown

/** Data the key travels with, of plain data, which the key is held to as it is given. */
type GuardedData<DataSchema extends z.ZodTypeAny | undefined> =
    [DataSchema] extends [z.ZodTypeAny]
        ? [z.input<DataSchema>] extends [Fingerprintable] ? unknown : { readonly retryGuardNeedsPlainData: never }
        : { readonly retryGuardNeedsData: never }

type GuardedBy<Given> = { readonly result?: z.ZodType<Given, z.ZodTypeDef, unknown> }

/** What every operation is made by: `implement` gives it the authorizer it runs, and `internalCall` runs it with none. */
function subOperationParts<
    Return,
    Flag extends TransactionFlag,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    PrismaWhereFilter extends object | undefined
>(
    serviceOperationConfig: OperationParts<ParamsSchema, DataSchema, Return, Flag, PrismaWhereFilter>
) {
    type OpensTransaction = OpensTransactionOf<Flag>

    const implement = <ImplementationParamsSchema extends z.ZodTypeAny | undefined = undefined, Given = Return>(
        implementationArgs:
            & ImplementationParts<OpensTransaction, ImplementationParamsSchema, ParamsSchema, DataSchema, PrismaWhereFilter>
            & { retryGuard?: RetryGuard<Given> }
    ): ServiceOperation<OpensTransaction, Return | Given, ParamsSchema, DataSchema, ImplementationParamsSchema> => {
        const expectedArgsArePresent = (
            args: ServiceOperationExecuteArgs<'UNSAFE', ParamsSchema, DataSchema, ImplementationParamsSchema>,
            implementationParamsParse: z.SafeParseReturnType<unknown, unknown> | undefined,
        ): args is ServiceOperationExecuteArgs<'SAFE', ParamsSchema, DataSchema, ImplementationParamsSchema> => {
            const paramsMatch = Boolean(args.params) === Boolean(serviceOperationConfig.paramsSchema)
            const dataMatches = Boolean(args.data) === Boolean(serviceOperationConfig.dataSchema)
            // Boolean-truthiness can't be used here like it is for params/data above: an
            // implementationParamsSchema of z.undefined() is a valid, truthy schema whose only
            // correct value is the falsy `undefined` - so this reads the schema's parse outcome
            // instead of comparing truthiness of the schema and the value.
            const implementationParamsMatch = implementationParamsParse
                ? implementationParamsParse.success
                : args.implementationParams === undefined
            return paramsMatch && dataMatches && implementationParamsMatch
        }

        const executeOperation = async ({
            implementationParams, params, data, retryKey, ...context
        }:
            & ServiceOperationExecuteArgs<'UNSAFE', ParamsSchema, DataSchema, ImplementationParamsSchema>
            & ServiceContextOverride
        ): Promise<Return | Given> => {
            const args = {
                implementationParams,
                params,
                data,
            }

            if (args.params) {
                const paramsSchema = serviceOperationConfig.paramsSchema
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
                const dataSchema = serviceOperationConfig.dataSchema
                if (!dataSchema) {
                    throw new Smorekopp(
                        'BAD PARAMETERS', 'Service operation recieved data, but has no data schema. 1'
                    )
                }
                const dataParse = parseData(dataSchema, args.data)
                if (!dataParse.success) {
                    if (process.env.NODE_ENV !== 'test') {
                        logger.debug('Service operation data failed validation.', { dataParse })
                    }
                    throw new ParseError(dataParse, 'data')
                }
                args.data = dataParse.data
            }

            const implementationParamsSchema = implementationArgs.implementationParamsSchema
            if (args.implementationParams && !implementationParamsSchema) {
                throw new Smorekopp(
                    'BAD PARAMETERS',
                    'Service operation recieved implementation params, but has no implementation params schema.'
                )
            }
            const implementationParamsParse = implementationParamsSchema?.safeParse(args.implementationParams)
            if (implementationParamsParse?.success) {
                args.implementationParams = implementationParamsParse.data
            } else if (implementationParamsParse && args.implementationParams) {
                // The issues travel with the error, as the data's do. A falsy value the schema refuses
                // is answered below, as missing arguments are.
                logger.info('Service operation implementation params failed validation.', { implementationParamsParse })
                throw new ParseError(implementationParamsParse, 'params')
            }

            if (!expectedArgsArePresent(args, implementationParamsParse)) {
                throw new Smorekopp(
                    'SERVER ERROR',
                    'Service operation recieved invalid arguments.'
                )
            }

            const run = async (
                { prisma, session }: ServiceOperationContext<OpensTransaction>
            ): Promise<Return | Given> => {
                // Then, authorize user.
                // This has to be done after the validation because the
                // authorizer might use the data to authorize the user.
                const prismaWhereFilter: PrismaWhereFilter | undefined = await (async () => {
                    if (session) {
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

                const { body: bodyOfEither } = serviceOperationConfig
                const body = () => prismaErrorWrapper(() => (bodyOfEither.read
                    ? bodyOfEither.operation({ ...args, prisma }, prismaWhereFilter)
                    : bodyOfEither.operation(
                        { ...args, prisma, caller: callerStandingFor(session) },
                        prismaWhereFilter,
                    )
                ))
                const guard = implementationArgs.retryGuard
                const act = guard && session && actOf(guard.name, session, retryKey, args)
                if (!guard || !act) return body()
                if (isPrismaClient(prisma)) {
                    throw new Smorekopp('SERVER ERROR', `${act.operation} is guarded against retries outside a transaction.`)
                }
                return prismaErrorWrapper(() => runOnce(prisma, act, guard.result, body))
            }

            // The context is resolved first, so the operation joins the caller's transaction when it is in one.
            return withServiceContext(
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
            )
        }

        const enterOperation = ({ caller, ...args }:
            & ServiceOperationExecuteArgs<'UNSAFE', ParamsSchema, DataSchema, ImplementationParamsSchema>
            & CallContext<OpensTransaction>
        ) => executeOperation(caller ? { ...args, session: calledForOf(caller) } : args)
        enterOperation.internalCall = (
            args:
                & ServiceOperationExecuteArgs<'SAFE', ParamsSchema, DataSchema, ImplementationParamsSchema>
                & InternalCallContext<OpensTransaction>
        ) => executeOperation({ ...args, session: null })
        enterOperation.paramsSchema = serviceOperationConfig.paramsSchema
        enterOperation.dataSchema = serviceOperationConfig.dataSchema
        enterOperation.implementationParamsSchema = implementationArgs.implementationParamsSchema
        enterOperation.retryGuard = implementationArgs.retryGuard !== undefined

        return enterOperation
    }
    return {
        /** As declared, so a type can tell the operations apart by it. */
        transaction: serviceOperationConfig.transaction,
        implement,
        /** Implements the sub-operation right away with no ownership check, and calls it internally. */
        internalCall: (
            args:
                & ServiceOperationExecuteArgs<'SAFE', ParamsSchema, DataSchema, undefined>
                & InternalCallContext<OpensTransaction>
        ) => implement({
            authorizer: () => Require.nothing(),
            ownershipCheck: () => true,
        }).internalCall(args),
    }
}

/**
 * The operation of a contract entry. Its schemas and its authorizer are the entry's, so it cannot run
 * another authorizer than its own. `authorizerData` gives the data the authorizer still needs.
 */
export function defineOperation<
    Mark,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    EntryAuthorizer extends AnyEntryAuthorizer,
    ResultSchema extends GuardedResultSchema | undefined = undefined,
    Return extends ResultBound<ResultSchema> = ResultBound<ResultSchema>,
    Flag extends TransactionFlag = 'NONE',
    IsRead extends boolean = boolean,
>(
    entry:
        & ContractEntry<Mark, ParamsSchema, DataSchema, EntryAuthorizer>
        & ImplementingNothing
        & { readonly result?: ResultSchema }
        & DataFor<ResultSchema, DataSchema>,
    implementation:
        & EntryImplementation<Flag, Return, ParamsSchema, DataSchema, EntryAuthorizer, IsRead>
        & FlagFor<ResultSchema>
        & NoReadThatWrites<IsRead, Flag, DataSchema>,
): ServiceOperation<OpensTransactionOf<Flag>, GivenBy<ResultSchema, Return>, ParamsSchema, DataSchema, undefined>
    & Marked<Mark>
    & GuardOf<ResultSchema>

export function defineOperation<
    Flag extends TransactionFlag,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    EntryAuthorizer extends AnyEntryAuthorizer,
    Return,
    Given,
>(
    entry: ContractEntry<unknown, ParamsSchema, DataSchema, EntryAuthorizer> & GuardedBy<Given>,
    implementation: EntryImplementationOfEither<Flag, Return, ParamsSchema, DataSchema, EntryAuthorizer>,
) {
    const { params: paramsSchema, data: dataSchema } = entry
    const { transaction, authorizerData } = implementation
    return subOperationParts<Return, Flag, ParamsSchema, DataSchema, AuthorizerFilter<EntryAuthorizer>>({
        transaction,
        body: implementation,
        paramsSchema,
        dataSchema,
    }).implement({
        authorizer: async args => entry.authorizer.data(authorizerData ? await authorizerData(args) : {}),
        ownershipCheck: () => true,
        retryGuard: retryGuardOf(entry),
    })
}

type EntryImplementation<
    Flag extends TransactionFlag,
    Return,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    EntryAuthorizer extends AnyEntryAuthorizer,
    IsRead extends boolean,
> = {
    /**
     * Whether the operation only reads: it writes nothing, not through an operation it calls either. A
     * read's body is handed nothing of who asks and calls other operations with `internalCall` alone, and
     * the body of any other is handed `caller`, to hand on to an operation it calls or not.
     */
    read: IsRead,
    transaction?: Flag,
    operation: ServiceOperationOperation<
        OpensTransactionOf<Flag>, ParamsSchema, DataSchema, Return, AuthorizerFilter<EntryAuthorizer>, undefined, IsRead
    >,
} & AuthorizerDataConfig<ParamsSchema, DataSchema, EntryAuthorizer, OpensTransactionOf<Flag>, undefined>

type EntryImplementationOfEither<
    Flag extends TransactionFlag,
    Return,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    EntryAuthorizer extends AnyEntryAuthorizer,
> =
    & { transaction?: Flag }
    & BodyOfEither<OpensTransactionOf<Flag>, ParamsSchema, DataSchema, Return, AuthorizerFilter<EntryAuthorizer>>
    & AuthorizerDataConfig<ParamsSchema, DataSchema, EntryAuthorizer, OpensTransactionOf<Flag>, undefined>

/**
 * Required when the authorizer needs data, and refused when it needs none. It may give more than the
 * authorizer needs, as a read of everything a service's authorizers ask about does, but never a session.
 */
export type AuthorizerDataConfig<
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
    EntryAuthorizer extends AnyEntryAuthorizer,
    OpensTransaction extends boolean,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
> = [keyof EntryAuthorizerData<EntryAuthorizer>] extends [never]
    ? { authorizerData?: undefined }
    : {
        authorizerData: (
            args: ArgsAuthGetterAndOwnershipCheck<OpensTransaction, ParamsSchema, DataSchema, ImplementationParamsSchema>
        ) => Awaitable<EntryAuthorizerData<EntryAuthorizer> & { session?: never }>
    }

/** The filter an authorizer hands its operation, as the second argument of `operation`. */
type AuthorizerFilter<EntryAuthorizer extends AnyEntryAuthorizer> =
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Only the filter is read, and any matches the rest.
    EntryAuthorizer extends RequireBuilder<any, infer Filter extends object | undefined, any, any>
        ? ([Filter] extends [never] ? undefined : Filter)
        : undefined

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

function retryGuardOf<Given>(entry: { readonly name: string } & GuardedBy<Given>): RetryGuard<Given> | undefined {
    return entry.result && { name: entry.name, result: entry.result }
}
