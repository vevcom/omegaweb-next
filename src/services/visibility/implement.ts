import '@ow-server-only'
import { visibilityOperations } from './operations'
import {
    doubleLevelVisibilityContract,
    visibilityContract,
    visibilityInternalContract,
    visibilityOwnerInternalContract,
} from './contract'
import { ServiceError } from '@/services/error'
import { defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { z } from 'zod'
import type {
    DoubleLevelVisibilityAuthorizer,
    DoubleLevelVisibilityMatrix,
    VisibilityAuthorizer,
    VisibilityMatrix,
} from './types'
import type { ImplementedEntry, AnyEntryAuthorizer } from '@/services/serviceContract'
import type { ArgsAuthGetterAndOwnershipCheck, AuthorizerDataConfig } from '@/services/serviceOperation'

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
 * `authorizerData` gives the entry's authorizer the data it still needs. A caller names the owner by the
 * implementation params.
 *
 * The owner creates the visibility with `internal.create` in the transaction that creates its own
 * row, changes it with `internal.update`, and destroys it with `internal.destroy` once that row is gone.
 */
export function implementVisibilityRead<
    ImplementationParamsSchema extends z.ZodType<unknown>,
    ReadMark,
    ReadAuthorizer extends AnyEntryAuthorizer,
>(
    readMatrix: ImplementedEntry<typeof visibilityContract.readMatrix, ReadMark, ReadAuthorizer, ImplementationParamsSchema>,
    options: ReadOptions<ReadAuthorizer, ImplementationParamsSchema>,
) {
    const matrixOf = matrixReader(options.readVisibility)

    return {
        internal: {
            readMatrix: defineSubOperation(visibilityOwnerInternalContract(readMatrix.implementationParams).readMatrix, {
                read: true,
                operation: ({ prisma, params }) => matrixOf({ prisma, params }),
            }),
            create: visibilityOperations.createWithRequirements,
            update: visibilityOperations.update,
            destroy: visibilityOperations.destroy,
        },
        readMatrix: defineSubOperation(visibilityContract.readMatrix, {
            read: true,
            implementationParams: readMatrix.implementationParams,
            operation: ({ prisma, implementationParams }) => matrixOf({ prisma, params: implementationParams }),
        }).implement(readMatrix, { ...options, ownershipCheck: () => true }),
    } as const
}

type ReadOptions<ReadAuthorizer extends AnyEntryAuthorizer, ImplementationParamsSchema extends z.ZodType<unknown>> =
    & { readVisibility: ReadVisibility<ImplementationParamsSchema> }
    & AuthorizerDataConfig<undefined, undefined, ReadAuthorizer, false, ImplementationParamsSchema>

/**
 * The operations of one visibility an owning service holds, such as who owns a mailing list, from
 * the owner's implementation of `visibilityContract`. Each authorizer is given the owner's matrix, read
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

    return {
        ...read,
        update: visibilityOperations.update.implement(visibility.update, {
            authorizerData: async ({ prisma, implementationParams }) => ({
                visibility: await matrixOf({ prisma, params: implementationParams }),
            }),
            ownershipCheck: async ({ params, prisma, implementationParams }) => (await readVisibility({
                include: visibilityIncluder,
                prisma,
                implementationParams,
            })).id === params.visibilityId,
            beforeRun: ({ data }) => {
                if (emptyMeans === 'REFUSED' && data.requirements.length === 0) {
                    throw new ServiceError('BAD DATA', 'Du må velge hvem som kan administrere')
                }
            },
        }),
    } as const
}

type ImplementedVisibility<ImplementationParamsSchema extends z.ZodType<unknown>, ReadMark, UpdateMark> = {
    readonly readMatrix: ImplementedEntry<
        typeof visibilityContract.readMatrix, ReadMark, VisibilityAuthorizer, ImplementationParamsSchema
    >,
    readonly update: ImplementedEntry<
        typeof visibilityContract.update, UpdateMark, VisibilityAuthorizer, ImplementationParamsSchema
    >,
}

export const doubleLevelVisibilityOperations = {
    /** Creates both levels, and answers with what connects them to the row of their owner. */
    createLevels: defineSubOperation(visibilityInternalContract.createLevels, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const regular = await visibilityOperations.createWithRequirements.internalCall({
                prisma,
                data: { requirements: data.visibilityRegularRequirements },
            })
            const admin = await visibilityOperations.createWithRequirements.internalCall({
                prisma,
                data: { requirements: data.visibilityAdminRequirements },
            })
            return {
                visibilityRegular: { connect: { id: regular.id } },
                visibilityAdmin: { connect: { id: admin.id } },
            }
        },
    }),
    destroyLevels: defineSubOperation(visibilityInternalContract.destroyLevels, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            await visibilityOperations.destroy.internalCall({
                prisma,
                params: { visibilityId: params.visibilityAdminId },
            })
            await visibilityOperations.destroy.internalCall({
                prisma,
                params: { visibilityId: params.visibilityRegularId },
            })
        },
    }),
    updateRegularLevel: defineSubOperation(doubleLevelVisibilityContract.updateRegularLevel, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ prisma, params, data }) => visibilityOperations.update.internalCall({ prisma, params, data }),
    }),
    updateAdminLevel: defineSubOperation(doubleLevelVisibilityContract.updateAdminLevel, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ prisma, params, data }) => visibilityOperations.update.internalCall({ prisma, params, data }),
    }),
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
        DoubleLevelVisibilityAuthorizer,
        ImplementationParamsSchema
    >,
    readonly updateRegularLevel: ImplementedEntry<
        typeof doubleLevelVisibilityContract.updateRegularLevel,
        RegularMark,
        DoubleLevelVisibilityAuthorizer,
        ImplementationParamsSchema
    >,
    readonly updateAdminLevel: ImplementedEntry<
        typeof doubleLevelVisibilityContract.updateAdminLevel,
        AdminMark,
        DoubleLevelVisibilityAuthorizer,
        ImplementationParamsSchema
    >,
}

type UpdateArgs<ImplementationParamsSchema extends z.ZodType<unknown>> = ArgsAuthGetterAndOwnershipCheck<
    false,
    typeof doubleLevelVisibilityContract.updateRegularLevel.params,
    typeof doubleLevelVisibilityContract.updateRegularLevel.data,
    ImplementationParamsSchema
>

/**
 * The operations of the two visibilities an owning service holds as its regular and admin levels,
 * from the owner's implementation of `doubleLevelVisibilityContract`. Each authorizer is given the matrix
 * of both levels, read here.
 *
 * The owner creates both levels with `internal.createLevels` in the transaction that creates its own
 * row, and destroys them with `internal.destroyLevels` once that row is gone, since the row restricts
 * it. `internal.authorizerData` is the data of an authorizer of either level, for the owner's own entries.
 */
export function implementDoubleLevelVisibilityOperations<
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
    const readMatrix = defineSubOperation(
        visibilityOwnerInternalContract(implementationParamsSchema).readDoubleLevelMatrix,
        { read: true, operation: ({ prisma, params }) => doubleLevelMatrixOf(prisma, params) },
    )
    const ownsLevel = (level: 'regularLevel' | 'adminLevel') => async (
        { params, prisma, implementationParams }: UpdateArgs<ImplementationParamsSchema>,
    ) => {
        const visibilities = await readDoubleLevel({ include: visibilityIncluder, prisma, implementationParams })
        return visibilities[level].id === params.visibilityId
    }

    return {
        internal: {
            readDoubleLevelMatrix: readMatrix,
            createLevels: doubleLevelVisibilityOperations.createLevels,
            destroyLevels: doubleLevelVisibilityOperations.destroyLevels,
            authorizerData: async (
                args: Parameters<typeof readMatrix.internalCall>[0] & { data?: undefined, implementationParams?: undefined },
            ) => ({
                visibility: await readMatrix.internalCall(args),
            }),
        },
        readDoubleLevelMatrix: defineSubOperation(doubleLevelVisibilityContract.readDoubleLevelMatrix, {
            read: true,
            implementationParams: implementationParamsSchema,
            operation: ({ prisma, implementationParams }) => doubleLevelMatrixOf(prisma, implementationParams),
        }).implement(visibility.readDoubleLevelMatrix, {
            authorizerData: async ({ prisma, implementationParams }) => ({
                visibility: await doubleLevelMatrixOf(prisma, implementationParams),
            }),
            ownershipCheck: () => true,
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
