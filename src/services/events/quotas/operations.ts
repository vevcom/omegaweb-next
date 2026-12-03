import '@ow-server-only'
import { eventQuotaContract } from './contract'
import { eventQuotaSchemas } from './schemas'
import { readEventAccess, readEventIdOfQuota } from '@/services/events/access'
import { changedFields } from '@/lib/changedFields'
import { ServiceError } from '@/services/error'
import { defineSubOperation } from '@/services/serviceOperation'
import { implementVisibilityRead } from '@/services/visibility/implement'

// Who may register through a quota is changed with the quota, by saving the event's setup.
const visibility = implementVisibilityRead(eventQuotaContract.visibility, {
    authorizerData: async ({ prisma, implementationParams }) => readEventAccess(
        prisma,
        await readEventIdOfQuota(prisma, implementationParams.id)
    ),
    readVisibility: async ({ prisma, implementationParams, include }) => (
        await prisma.eventQuota.findUniqueOrThrow({
            where: { id: implementationParams.id },
            select: { visibility: { include } },
        })
    ).visibility,
})

/*
 * The writes of the quotas. They change the quotas and nothing else: whoever calls them holds
 * `lockEvent` and puts the registrations where they then belong once it is done, and checks that
 * the event is still seen by someone. `eventOperations.saveSetup` does.
 */

/** Creates a quota with its visibility, last in the fill order of its variant. */
const create = defineSubOperation({
    paramsSchema: () => eventQuotaSchemas.params.create,
    dataSchema: () => eventQuotaSchemas.data.create,
    transaction: 'RUNS_IN',
    operation: () => async ({ prisma, params, data }) => {
        const last = await prisma.eventQuota.findFirst({
            where: { variantId: params.variantId },
            orderBy: { order: 'desc' },
            select: { order: true },
        })
        const quotaVisibility = await visibility.internal.create.internalCall({
            prisma,
            data: { requirements: data.visibilityRequirements },
        })

        return await prisma.eventQuota.create({
            data: {
                variantId: params.variantId,
                order: (last?.order ?? -1) + 1,
                name: data.name,
                places: data.places,
                visibilityId: quotaVisibility.id,
            },
        })
    },
})

/** Changes the name and the places of a quota, and who may register through it when that is given. */
const update = defineSubOperation({
    paramsSchema: () => eventQuotaSchemas.params.update,
    dataSchema: () => eventQuotaSchemas.data.update,
    transaction: 'RUNS_IN',
    operation: () => async ({ prisma, params, data: { visibilityRequirements, ...fields } }) => {
        const quota = await prisma.eventQuota.update({ where: { id: params.id }, data: fields })
        if (visibilityRequirements) {
            await visibility.internal.update.internalCall({
                prisma,
                params: { visibilityId: quota.visibilityId },
                data: { requirements: visibilityRequirements },
            })
        }
        return quota
    },
})

/** Removes a quota and its visibility, once no one is registered through it. */
const destroy = defineSubOperation({
    paramsSchema: () => eventQuotaSchemas.params.destroy,
    transaction: 'RUNS_IN',
    operation: () => async ({ prisma, params }) => {
        const quota = await prisma.eventQuota.findUniqueOrThrow({
            where: { id: params.id },
            select: { visibilityId: true, _count: { select: { registrations: true } } },
        })
        if (quota._count.registrations > 0) {
            throw new ServiceError(
                'BAD PARAMETERS',
                'Kvoten har påmeldte. Flytt eller meld av dem før du fjerner den.'
            )
        }

        await prisma.eventQuota.delete({ where: { id: params.id } })
        await visibility.internal.destroy.internalCall({
            prisma,
            params: { visibilityId: quota.visibilityId },
        })
    },
})

/** Puts the quotas of a variant in the fill order given, which must name each of them once. */
const reorder = defineSubOperation({
    paramsSchema: () => eventQuotaSchemas.params.reorder,
    dataSchema: () => eventQuotaSchemas.data.reorder,
    transaction: 'RUNS_IN',
    operation: () => async ({ prisma, params, data }) => {
        const quotas = await prisma.eventQuota.findMany({
            where: { variantId: params.variantId },
            select: { id: true, order: true },
        })
        const given = new Set(data.quotaIds)
        if (given.size !== data.quotaIds.length || given.size !== quotas.length
            || !quotas.every(quota => given.has(quota.id))) {
            throw new ServiceError('BAD PARAMETERS', 'Rekkefølgen må nevne hver kvote i varianten én gang.')
        }

        const moved = data.quotaIds
            .map((quotaId, order) => ({ quotaId, order }))
            .filter(({ quotaId, order }) => quotas.find(quota => quota.id === quotaId)?.order !== order)
        await Promise.all(moved.map(({ quotaId, order }) => prisma.eventQuota.update({
            where: { id: quotaId },
            data: { order },
        })))
    },
})

/**
 * Makes the quotas of a variant the ones given, in the order given: creates those without an id,
 * changes those with one and removes the ones left out, which is refused for a quota someone is
 * registered through. A quota given as it is already is left alone.
 */
const saveSetup = defineSubOperation({
    paramsSchema: () => eventQuotaSchemas.params.saveSetup,
    dataSchema: () => eventQuotaSchemas.data.saveSetup,
    transaction: 'RUNS_IN',
    operation: () => async ({ prisma, params, data }) => {
        const existing = await prisma.eventQuota.findMany({
            where: { variantId: params.variantId },
            select: { id: true, name: true, places: true },
        })
        const keptIds = data.quotas.flatMap(quota => (quota.id === undefined ? [] : [quota.id]))
        if (!keptIds.every(id => existing.some(quota => quota.id === id))) {
            throw new ServiceError('BAD PARAMETERS', 'Kvoten hører ikke til varianten.')
        }

        for (const quota of existing) {
            if (!keptIds.includes(quota.id)) await destroy.internalCall({ prisma, params: { id: quota.id } })
        }
        const quotaIds: number[] = []
        for (const { id, ...fields } of data.quotas) {
            const known = existing.find(quota => quota.id === id)
            if (!known) {
                quotaIds.push((await create.internalCall({ prisma, params, data: fields })).id)
            } else {
                const { visibilityRequirements, ...row } = fields
                // The visibility tells for itself whether its requirements are the ones given.
                await update.internalCall({
                    prisma,
                    params: { id: known.id },
                    data: { ...changedFields(known, row), visibilityRequirements },
                })
                quotaIds.push(known.id)
            }
        }
        await reorder.internalCall({ prisma, params, data: { quotaIds } })
    },
})

export const eventQuotaOperations = {
    visibility,

    internal: {
        create,
        update,
        destroy,
        reorder,
        saveSetup,
    },
} as const
