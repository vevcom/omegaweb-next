import type { ServiceOperation } from '@/services/serviceOperation'
import type { ErrorMessage, ErrorCode } from '@/services/error'
import type { z } from 'zod'

/**
 * The return type of an action on error.
 */
export type ActionError = {
    success: false,
    errorCode: ErrorCode,
    httpCode: number,
    error?: ErrorMessage[],
}

/**
 * The return type of an action on success.
 */
export type ActionData<T = undefined> = {
    success: true,
    data: T,
}

/**
 * The return type of an action. Either success with data or error with error info.
 */
export type ActionReturn<T = undefined> = ActionData<T> | ActionError

type DataArgument<DataSchema extends z.ZodTypeAny> = { data: z.input<DataSchema>, retryKey?: string }

export type Action<
    Return,
    ImplementationParamsSchema extends z.ZodTypeAny | undefined,
    ParamsSchema extends z.ZodTypeAny | undefined,
    DataSchema extends z.ZodTypeAny | undefined,
> = (
    ImplementationParamsSchema extends z.ZodTypeAny ? (
        ParamsSchema extends z.ZodTypeAny ? (
            DataSchema extends z.ZodTypeAny ? (
                (
                    implementationParams: { implementationParams: z.input<ImplementationParamsSchema> },
                    params: { params: z.input<ParamsSchema> },
                    data: DataArgument<DataSchema>
                ) => Promise<ActionReturn<Return>>
            ) : (
                (
                    implementationParams: { implementationParams: z.input<ImplementationParamsSchema> },
                    params: { params: z.input<ParamsSchema> },
                ) => Promise<ActionReturn<Return>>
            )
        ) : (
        DataSchema extends z.ZodTypeAny ? (
                (
                    implementationParams: { implementationParams: z.input<ImplementationParamsSchema> },
                    params: { params: undefined },
                    data: DataArgument<DataSchema>
                ) => Promise<ActionReturn<Return>>
            ) : (
                (
                    implementationParams: { implementationParams: z.input<ImplementationParamsSchema> },
                ) => Promise<ActionReturn<Return>>
            )
        )
    ) : (
        ParamsSchema extends z.ZodTypeAny ? (
            DataSchema extends z.ZodTypeAny ? (
                (
                    params: { params: z.input<ParamsSchema> },
                    data: DataArgument<DataSchema>
                ) => Promise<ActionReturn<Return>>
            ) : (
                (
                    params: { params: z.input<ParamsSchema> },
                ) => Promise<ActionReturn<Return>>
            )
        ) : (
            DataSchema extends z.ZodTypeAny ? (
                (
                    data: DataArgument<DataSchema>
                ) => Promise<ActionReturn<Return>>
            ) : (
                () => Promise<ActionReturn<Return>>
            )
        )
    )
)


/**
 * Utility type to extract the action function type from a service operation.
 *
 * Takes a finished implemented service operation and returns the type of the
 * function that makeAction would return for it.
 *
 * @example
 * ```typescript
 * const myOperation = defineOperation(fooContract.update, {...})
 * type MyActionType = ActionFromServiceOperation<typeof myOperation>
 * // MyActionType is now the function type with correct parameters and ActionReturn
 * ```
 */
export type ActionFromServiceOperation<T> =
    T extends ServiceOperation<
        boolean,
        infer Return,
        infer ParamsSchema,
        infer DataSchema,
        infer ImplementationParamsSchema
    > ? Action<Return, ImplementationParamsSchema, ParamsSchema, DataSchema> : 'FAILED_SERVICE_MATCH'
