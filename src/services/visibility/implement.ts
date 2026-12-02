import '@ow-server-only'
import { visibilityOperations } from './operations'
import { doubleLevelVisibilityContract, visibilityContract } from './contract'
import { ServiceError } from '@/services/error'
import { defineOperation, defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Authorizer } from '@/auth/authorizer/Authorizer'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { z } from 'zod'
import type { DoubleLevelVisibilityMatrix, DoubleLevelVisibilityRule, VisibilityMatrix, VisibilityRule } from './types'
import type { Awaitable } from '@/lib/awaitable'
import type { ImplementedEntry, Rule, RuleData } from '@/services/serviceContract'
import type { ArgsAuthGetterAndOwnershipCheck } from '@/services/serviceOperation'

type Authorizers<
    ImplementationParamsSchema extends z.ZodType<unknown>,
> = {
    readDoubleLevelMatrix: (
        args: {
            prisma: PrismaPossibleTransaction<false>,
            params: z.infer<ImplementationParamsSchema>,
            doubleLevelMatrix: DoubleLevelVisibilityMatrix,
        }
    ) => Awaitable<Authorizer>
    updateRegularLevel: (
        args: {
            prisma: PrismaPossibleTransaction<false>,
            implementationParams: z.infer<ImplementationParamsSchema>,
            doubleLevelMatrix: DoubleLevelVisibilityMatrix,
        }
    ) => Awaitable<Authorizer>,
    updateAdminLevel: (
        args: {
            prisma: PrismaPossibleTransaction<false>,
            implementationParams: z.infer<ImplementationParamsSchema>,
            doubleLevelMatrix: DoubleLevelVisibilityMatrix,
        }
    ) => Awaitable<Authorizer>
}

// In the order they were saved in, which is the order the editor showed them in.
export const visibilityIncluder = {
    requirements: {
        orderBy: { id: 'asc' },
        include: {
            conditions: { orderBy: { id: 'asc' } },
        },
    },
} as const

type ReadVisibilityDoubleLevel<ImplementationParamsSchema extends z.ZodType<unknown>> = (
    args: {
        include: typeof visibilityIncluder,
        prisma: PrismaPossibleTransaction<false>,
        implementationParams: z.infer<ImplementationParamsSchema>
    }
) => Promise<{
    regularLevel: Prisma.VisibilityGetPayload<{ include: typeof visibilityIncluder }>,
    adminLevel: Prisma.VisibilityGetPayload<{ include: typeof visibilityIncluder }>
}>

type ReadAuthorizer<ImplementationParamsSchema extends z.ZodType<unknown>> = (args: {
    prisma: PrismaPossibleTransaction<false>,
    params: z.infer<ImplementationParamsSchema>,
    matrix: VisibilityMatrix,
}) => Awaitable<Authorizer>

type ReadVisibility<ImplementationParamsSchema extends z.ZodType<unknown>> = (args: {
    include: typeof visibilityIncluder,
    prisma: PrismaPossibleTransaction<false>,
    implementationParams: z.infer<ImplementationParamsSchema>,
}) => Promise<Prisma.VisibilityGetPayload<{ include: typeof visibilityIncluder }>>

function matrixReader<ImplementationParamsSchema extends z.ZodType<unknown>>(
    readVisibility: ReadVisibility<ImplementationParamsSchema>,
) {
    return async ({ prisma, params }: {
        prisma: PrismaPossibleTransaction<false>,
        params: z.infer<ImplementationParamsSchema>,
    }): Promise<VisibilityMatrix> => toMatrix(await readVisibility({
        prisma,
        implementationParams: params,
        include: visibilityIncluder,
    }))
}

/**
 * Reading one visibility an owning service holds, such as who administrates an event, from the
 * owner's entry implementing `visibilityContract.readMatrix`. For an owner that changes the
 * visibility itself, along with what it guards, and so has no use for an update of its own.
 * `authorizerData` gives the entry's rule the data it still needs. The read takes the
 * implementation params as its params.
 *
 * The owner creates the visibility with `internal.create` in the transaction that creates its own
 * row, changes it with `internal.update`, and destroys it with `internal.destroy` once that row is gone.
 */
export function implementVisibilityRead<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadMark,
    ReadRule extends Rule,
>(
    readMatrix: ImplementedRead<ImplementationParamsSchema, ReadMark, ReadRule>,
    options: ReadOptions<ReadRule, ImplementationParamsSchema>,
): VisibilityRead<ImplementationParamsSchema>

/** As above, with a bare authorizer given the matrix, for an owner not in the contract form. */
export function implementVisibilityRead<
    const ImplementationParamsSchema extends z.ZodType<unknown>
>(config: ReadByAuthorizer<ImplementationParamsSchema>): VisibilityRead<ImplementationParamsSchema>

export function implementVisibilityRead<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadMark,
    ReadRule extends Rule,
>(
    readMatrixOrConfig:
        | ImplementedRead<ImplementationParamsSchema, ReadMark, ReadRule>
        | ReadByAuthorizer<ImplementationParamsSchema>,
    options?: ReadOptions<ReadRule, ImplementationParamsSchema>,
) {
    if ('implementationParamsSchema' in readMatrixOrConfig) {
        const { implementationParamsSchema, authorizer, readVisibility } = readMatrixOrConfig
        const matrixOf = matrixReader(readVisibility)
        return visibilityReadOperations({
            implementationParamsSchema,
            authorizer: async ({ prisma, params }) => authorizer({
                prisma,
                params,
                matrix: await matrixOf({ prisma, params }),
            }),
            readVisibility,
        })
    }
    if (!options) throw new Error('An implemented visibility read was given no reader.')
    const { readVisibility, authorizerData } = options
    return visibilityReadOperations({
        implementationParamsSchema: readMatrixOrConfig.implementationParams,
        authorizer: async ({ prisma, params }) => readMatrixOrConfig.authorizer.data(
            authorizerData ? await authorizerData({ prisma, implementationParams: params }) : {}
        ),
        readVisibility,
    })
}

type ImplementedRead<ImplementationParamsSchema extends z.ZodType<unknown>, ReadMark, ReadRule extends Rule> =
    ImplementedEntry<typeof visibilityContract.readMatrix, ReadMark, ReadRule, ImplementationParamsSchema>

type VisibilityRead<ImplementationParamsSchema extends z.ZodType<unknown>> =
    ReturnType<typeof visibilityReadOperations<ImplementationParamsSchema>>

type ReadOptions<ReadRule extends Rule, ImplementationParamsSchema extends z.ZodType<unknown>> =
    & { readVisibility: ReadVisibility<ImplementationParamsSchema> }
    & ReadData<ReadRule, ImplementationParamsSchema>

type ReadByAuthorizer<ImplementationParamsSchema extends z.ZodType<unknown>> = {
    implementationParamsSchema: ImplementationParamsSchema,
    authorizer: ReadAuthorizer<ImplementationParamsSchema>,
    readVisibility: ReadVisibility<ImplementationParamsSchema>,
}

/**
 * The data the read's rule still needs, given the implementation params, which are the read's
 * params: required when the rule needs data and refused when it needs none, as for an entry's `implement`.
 */
type ReadData<ReadRule extends Rule, ImplementationParamsSchema extends z.ZodType<unknown>> =
    [keyof RuleData<ReadRule>] extends [never]
        ? { authorizerData?: undefined }
        : {
            authorizerData: (args: {
                prisma: PrismaPossibleTransaction<false>,
                implementationParams: z.infer<ImplementationParamsSchema>,
            }) => Awaitable<RuleData<ReadRule> & { session?: never }>
        }

function visibilityReadOperations<ImplementationParamsSchema extends z.ZodType<unknown>>({
    implementationParamsSchema,
    authorizer,
    readVisibility,
}: {
    implementationParamsSchema: ImplementationParamsSchema,
    authorizer: (args: {
        prisma: PrismaPossibleTransaction<false>,
        params: z.infer<ImplementationParamsSchema>,
    }) => Awaitable<Authorizer>,
    readVisibility: ReadVisibility<ImplementationParamsSchema>,
}) {
    const matrixOf = matrixReader(readVisibility)

    return {
        internal: {
            readMatrix: defineSubOperation({
                paramsSchema: () => implementationParamsSchema,
                operation: () => ({ prisma, params }) => matrixOf({ prisma, params }),
            }),
            create: visibilityOperations.createWithRequirements,
            update: visibilityOperations.update,
            destroy: visibilityOperations.destroy,
        },

        readMatrix: defineOperation({
            paramsSchema: implementationParamsSchema,
            authorizer,
            operation: ({ params, prisma }) => matrixOf({ params, prisma }),
        }),
    } as const
}

/**
 * The operations of one visibility an owning service holds, such as who owns a mailing list, from
 * the owner's implementation of `visibilityContract`. Each rule is given the owner's matrix, read
 * here. `emptyMeans` says what an update to no requirements at all is: 'EVERYONE' lets it through,
 * 'REFUSED' rejects it, for a visibility where that would hand the resource to everyone.
 */
export function implementVisibilityOperations<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadMark,
    UpdateMark,
>(
    visibility: ImplementedVisibility<ImplementationParamsSchema, ReadMark, UpdateMark>,
    { readVisibility, emptyMeans }: {
        readVisibility: ReadVisibility<ImplementationParamsSchema>,
        emptyMeans: 'EVERYONE' | 'REFUSED',
    },
) {
    const matrixOf = matrixReader(readVisibility)
    const read = implementVisibilityRead(visibility.readMatrix, {
        readVisibility,
        authorizerData: async ({ prisma, implementationParams }) => ({
            visibility: await matrixOf({ prisma, params: implementationParams }),
        }),
    })
    const update = defineSubOperation(visibilityContract.update, {
        transaction: 'RUNS_IN',
        operation: ({ prisma, params, data }) => {
            if (emptyMeans === 'REFUSED' && data.requirements.length === 0) {
                throw new ServiceError('BAD DATA', 'Du må velge hvem som kan administrere')
            }
            return visibilityOperations.update.internalCall({ prisma, params, data })
        },
    })

    return {
        ...read,
        update: update.implement(visibility.update, {
            authorizerData: async ({ prisma, implementationParams }) => ({
                visibility: await matrixOf({ prisma, params: implementationParams }),
            }),
            ownershipCheck: async ({ params, prisma, implementationParams }) => (await readVisibility({
                include: visibilityIncluder,
                prisma,
                implementationParams,
            })).id === params.visibilityId,
        }),
    } as const
}

type ImplementedVisibility<ImplementationParamsSchema extends z.ZodType<unknown>, ReadMark, UpdateMark> = {
    readonly readMatrix: ImplementedEntry<
        typeof visibilityContract.readMatrix, ReadMark, VisibilityRule, ImplementationParamsSchema
    >,
    readonly update: ImplementedEntry<
        typeof visibilityContract.update, UpdateMark, VisibilityRule, ImplementationParamsSchema
    >,
}

const doubleLevelVisibilityOperations = {
    updateRegularLevel: defineSubOperation(doubleLevelVisibilityContract.updateRegularLevel, {
        transaction: 'RUNS_IN',
        operation: ({ prisma, params, data }) => visibilityOperations.update.internalCall({ prisma, params, data }),
    }),
    updateAdminLevel: defineSubOperation(doubleLevelVisibilityContract.updateAdminLevel, {
        transaction: 'RUNS_IN',
        operation: ({ prisma, params, data }) => {
            if (data.requirements.length === 0) {
                throw new ServiceError('BAD DATA', 'Du må velge hvem som kan administrere')
            }
            return visibilityOperations.update.internalCall({ prisma, params, data })
        },
    }),
}

/**
 * The operations of the two visibilities an owning service holds as its regular and admin levels,
 * from the owner's implementation of `doubleLevelVisibilityContract`. Each rule is given the matrix
 * of both levels, read here.
 * `internal.create` and `internal.destroy` take one level at a time.
 */
export function implementDoubleLevelVisibilityOperations<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadMark,
    RegularMark,
    AdminMark,
>(
    visibility: ImplementedDoubleLevelVisibility<ImplementationParamsSchema, ReadMark, RegularMark, AdminMark>,
    options: { readDoubleLevel: ReadVisibilityDoubleLevel<ImplementationParamsSchema> },
): ReturnType<typeof implementImplementedDoubleLevelVisibility<ImplementationParamsSchema, ReadMark, RegularMark, AdminMark>>

/**
 * The operations of the two visibilities an owning service holds as its regular and admin levels.
 * `internal.create` and `internal.destroy` take one level at a time.
 */
export function implementDoubleLevelVisibilityOperations<
    const ImplementationParamsSchema extends z.ZodType<unknown>
>(config: {
    implementationParamsSchema: ImplementationParamsSchema,
    authorizers: Authorizers<ImplementationParamsSchema>,
    readDoubleLevel: ReadVisibilityDoubleLevel<ImplementationParamsSchema>,
}): ReturnType<typeof implementDoubleLevelVisibilityByAuthorizers<ImplementationParamsSchema>>

export function implementDoubleLevelVisibilityOperations<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadMark,
    RegularMark,
    AdminMark,
>(
    visibilityOrConfig:
        | ImplementedDoubleLevelVisibility<ImplementationParamsSchema, ReadMark, RegularMark, AdminMark>
        | {
            implementationParamsSchema: ImplementationParamsSchema,
            authorizers: Authorizers<ImplementationParamsSchema>,
            readDoubleLevel: ReadVisibilityDoubleLevel<ImplementationParamsSchema>,
        },
    options?: { readDoubleLevel: ReadVisibilityDoubleLevel<ImplementationParamsSchema> },
) {
    if ('authorizers' in visibilityOrConfig) return implementDoubleLevelVisibilityByAuthorizers(visibilityOrConfig)
    if (!options) throw new Error('An implemented double level visibility was given no reader.')
    return implementImplementedDoubleLevelVisibility(visibilityOrConfig, options)
}

type ImplementedDoubleLevelVisibility<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadMark,
    RegularMark,
    AdminMark,
> = {
    readonly readDoubleLevelMatrix: ImplementedEntry<
        typeof doubleLevelVisibilityContract.readDoubleLevelMatrix,
        ReadMark,
        DoubleLevelVisibilityRule,
        ImplementationParamsSchema
    >,
    readonly updateRegularLevel: ImplementedEntry<
        typeof doubleLevelVisibilityContract.updateRegularLevel,
        RegularMark,
        DoubleLevelVisibilityRule,
        ImplementationParamsSchema
    >,
    readonly updateAdminLevel: ImplementedEntry<
        typeof doubleLevelVisibilityContract.updateAdminLevel,
        AdminMark,
        DoubleLevelVisibilityRule,
        ImplementationParamsSchema
    >,
}

type UpdateArgs<ImplementationParamsSchema extends z.ZodType<unknown>> = ArgsAuthGetterAndOwnershipCheck<
    false,
    typeof doubleLevelVisibilityContract.updateRegularLevel.params,
    typeof doubleLevelVisibilityContract.updateRegularLevel.data,
    ImplementationParamsSchema
>

function implementImplementedDoubleLevelVisibility<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadMark,
    RegularMark,
    AdminMark,
>(
    visibility: ImplementedDoubleLevelVisibility<ImplementationParamsSchema, ReadMark, RegularMark, AdminMark>,
    { readDoubleLevel }: { readDoubleLevel: ReadVisibilityDoubleLevel<ImplementationParamsSchema> },
) {
    const implementationParamsSchema = visibility.readDoubleLevelMatrix.implementationParams
    const doubleLevelMatrixOf = async (
        prisma: PrismaPossibleTransaction<false>,
        implementationParams: z.infer<ImplementationParamsSchema>,
    ): Promise<DoubleLevelVisibilityMatrix> => {
        const visibilities = await readDoubleLevel({ prisma, implementationParams, include: visibilityIncluder })
        return { regularLevel: toMatrix(visibilities.regularLevel), adminLevel: toMatrix(visibilities.adminLevel) }
    }
    const readMatrix = defineSubOperation({
        paramsSchema: () => implementationParamsSchema,
        operation: () => ({ prisma, params }) => doubleLevelMatrixOf(prisma, params),
    })
    const ownsLevel = (level: 'regularLevel' | 'adminLevel') => async (
        { params, prisma, implementationParams }: UpdateArgs<ImplementationParamsSchema>,
    ) => {
        const visibilities = await readDoubleLevel({ include: visibilityIncluder, prisma, implementationParams })
        return visibilities[level].id === params.visibilityId
    }

    return {
        internal: {
            readDoubleLevelMatrix: readMatrix,
            create: visibilityOperations.createWithRequirements,
            destroy: visibilityOperations.destroy,
        },
        readDoubleLevelMatrix: defineOperation({
            paramsSchema: implementationParamsSchema,
            authorizer: async ({ prisma, params }) => visibility.readDoubleLevelMatrix.authorizer.data({
                visibility: await doubleLevelMatrixOf(prisma, params),
            }),
            operation: ({ prisma, params }) => doubleLevelMatrixOf(prisma, params),
        }),
        updateRegularLevel: doubleLevelVisibilityOperations.updateRegularLevel.implement(visibility.updateRegularLevel, {
            authorizerData: async ({ prisma, implementationParams }) => ({
                visibility: await doubleLevelMatrixOf(prisma, implementationParams),
            }),
            ownershipCheck: ownsLevel('regularLevel'),
        }),
        updateAdminLevel: doubleLevelVisibilityOperations.updateAdminLevel.implement(visibility.updateAdminLevel, {
            authorizerData: async ({ prisma, implementationParams }) => ({
                visibility: await doubleLevelMatrixOf(prisma, implementationParams),
            }),
            ownershipCheck: ownsLevel('adminLevel'),
        }),
    } as const
}

function implementDoubleLevelVisibilityByAuthorizers<
    const ImplementationParamsSchema extends z.ZodType<unknown>
>({
    implementationParamsSchema,
    authorizers,
    readDoubleLevel,
}: {
    implementationParamsSchema: ImplementationParamsSchema,
    authorizers: Authorizers<ImplementationParamsSchema>,
    readDoubleLevel: ReadVisibilityDoubleLevel<ImplementationParamsSchema>,
}) {
    const doubleLevelMatrixOf = async ({ prisma, params }: {
        prisma: PrismaPossibleTransaction<false>,
        params: z.infer<ImplementationParamsSchema>,
    }): Promise<DoubleLevelVisibilityMatrix> => {
        const visibilities = await readDoubleLevel({
            prisma,
            implementationParams: params,
            include: visibilityIncluder,
        })

        return {
            regularLevel: toMatrix(visibilities.regularLevel),
            adminLevel: toMatrix(visibilities.adminLevel),
        }
    }

    return {
        internal: {
            readDoubleLevelMatrix: defineSubOperation({
                paramsSchema: () => implementationParamsSchema,
                operation: () => ({ prisma, params }) => doubleLevelMatrixOf({ prisma, params }),
            }),
            create: visibilityOperations.createWithRequirements,
            destroy: visibilityOperations.destroy,
        },

        readDoubleLevelMatrix: defineOperation({
            paramsSchema: implementationParamsSchema,
            authorizer: async (args) =>
                authorizers.readDoubleLevelMatrix({
                    prisma: args.prisma,
                    params: args.params,
                    doubleLevelMatrix: await doubleLevelMatrixOf({
                        params: args.params, prisma: args.prisma
                    })
                }),
            operation: async args => doubleLevelMatrixOf({
                params: args.params,
                prisma: args.prisma
            })
        }),
        updateRegularLevel: visibilityOperations.update.implement<ImplementationParamsSchema>({
            implementationParamsSchema,
            authorizer: async (args) =>
                authorizers.updateRegularLevel({
                    prisma: args.prisma,
                    implementationParams: args.implementationParams,
                    doubleLevelMatrix: await doubleLevelMatrixOf({
                        params: args.implementationParams, prisma: args.prisma
                    })
                }),
            ownershipCheck: async ({ params, prisma, implementationParams }) => (await readDoubleLevel({
                include: visibilityIncluder,
                prisma,
                implementationParams,
            })).regularLevel.id === params.visibilityId,
        }),
        updateAdminLevel: visibilityOperations.update.implement<ImplementationParamsSchema>({
            implementationParamsSchema,
            authorizer: async (args) =>
                authorizers.updateAdminLevel({
                    prisma: args.prisma,
                    implementationParams: args.implementationParams,
                    doubleLevelMatrix: await doubleLevelMatrixOf({
                        params: args.implementationParams, prisma: args.prisma
                    })
                }),
            ownershipCheck: async ({ params, prisma, implementationParams }) => (await readDoubleLevel({
                include: visibilityIncluder,
                prisma,
                implementationParams,
            })).adminLevel.id === params.visibilityId,
            beforeRun: ({ data }) => {
                if (data.requirements.length === 0) {
                    throw new ServiceError('BAD DATA', 'Du må velge hvem som kan administrere')
                }
            }
        })
    } as const
}

export function toMatrix(visibility: Prisma.VisibilityGetPayload<{ include: typeof visibilityIncluder }>): VisibilityMatrix {
    return {
        requirements: visibility.requirements.map(requirement => ({
            conditions: requirement.conditions.map(({ groupId, order, onlyActive, onlyAdmins }) => ({
                groupId,
                order,
                onlyActive,
                onlyAdmins,
            }))
        }))
    }
}
