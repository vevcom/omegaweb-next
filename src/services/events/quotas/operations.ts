import '@ow-server-only'
import { eventQuotaContract, eventQuotaInternalContract } from './contract'
import { readEventAccess, readEventIdOfQuota } from '@/services/events/access'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { changedFields } from '@/lib/changedFields'
import { ServiceError } from '@/services/error'
import { defineSubOperation } from '@/services/serviceOperation'
import { implementVisibilityRead } from '@/services/visibility/implement'
import { withRequirements } from '@/services/visibility/withRequirements'

// Who may register through a quota is changed with the quota, by saving the event's setup.
const visibility = implementVisibilityRead(eventQuotaContract.visibility, {
    authorizerData: async ({ prisma, implementationParams }) => readEventAccess.internalCall({
        prisma,
        params: { id: await readEventIdOfQuota(prisma, implementationParams.id) },
    }),
    readVisibility: async ({ prisma, implementationParams }) => {
        const quota = await prisma8Of(prisma).orm.public.EventQuota
            .whereUnique({ id: implementationParams.id })
            .select('id')
            .include('visibility', quotaVisibility => quotaVisibility.with(withRequirements))
            .firstOrThrow()
        return linked('EventQuota', quota).visibility
    },
})

/*
 * The writes of the quotas. They change the quotas and nothing else: whoever calls them holds
 * `lockEvent` and puts the registrations where they then belong once it is done, and checks that
 * the event is still seen by someone. `eventOperations.saveSetup` does.
 */

/** Creates a quota with its visibility, last in the fill order of its variant. */
const create = defineSubOperation(eventQuotaInternalContract.create, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data }) => {
        const { EventQuota } = prisma8Of(prisma).orm.public
        const last = await EventQuota
            .where({ variantId: params.variantId })
            .select('order')
            .orderBy(({ order }) => order.desc())
            .first()
        const quotaVisibility = await visibility.internal.create.internalCall({
            prisma,
            data: { requirements: data.visibilityRequirements },
        })

        return await EventQuota.create({
            variantId: params.variantId,
            order: (last?.order ?? -1) + 1,
            name: data.name,
            places: data.places,
            visibilityId: quotaVisibility.id,
        })
    },
})

/** Changes the name and the places of a quota, and who may register through it when that is given. */
const update = defineSubOperation(eventQuotaInternalContract.update, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data: { visibilityRequirements, ...fields } }) => {
        const quota = await orNotFound(
            prisma8Of(prisma).orm.public.EventQuota.whereUnique({ id: params.id }).updateFirst(fields)
        )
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
const destroy = defineSubOperation(eventQuotaInternalContract.destroy, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params }) => {
        const saved = prisma8Of(prisma).orm.public.EventQuota.whereUnique({ id: params.id }).select('visibilityId')
        const quota = await saved.include('registrations', registrations => registrations.count()).firstOrThrow()
        if (quota.registrations > 0) {
            throw new ServiceError(
                'BAD PARAMETERS',
                'Kvoten har påmeldte. Flytt eller meld av dem før du fjerner den.'
            )
        }

        await orNotFound(saved.deleteFirst())
        await visibility.internal.destroy.internalCall({
            prisma,
            params: { visibilityId: quota.visibilityId },
        })
    },
})

/** Puts the quotas of a variant in the fill order given, which must name each of them once. */
const reorder = defineSubOperation(eventQuotaInternalContract.reorder, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data }) => {
        const { EventQuota } = prisma8Of(prisma).orm.public
        const quotas = await EventQuota.where({ variantId: params.variantId }).select('id', 'order').all()
        const given = new Set(data.quotaIds)
        if (given.size !== data.quotaIds.length || given.size !== quotas.length
            || !quotas.every(quota => given.has(quota.id))) {
            throw new ServiceError('BAD PARAMETERS', 'Rekkefølgen må nevne hver kvote i varianten én gang.')
        }

        const moved = data.quotaIds
            .map((quotaId, order) => ({ quotaId, order }))
            .filter(({ quotaId, order }) => quotas.find(quota => quota.id === quotaId)?.order !== order)
        for (const { quotaId, order } of moved) await EventQuota.where({ id: quotaId }).updateAndCount({ order })
    },
})

/**
 * Makes the quotas of a variant the ones given, in the order given: creates those without an id,
 * changes those with one and removes the ones left out, which is refused for a quota someone is
 * registered through. A quota given as it is already is left alone.
 */
const saveSetup = defineSubOperation(eventQuotaInternalContract.saveSetup, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data }) => {
        const existing = await prisma8Of(prisma).orm.public.EventQuota
            .where({ variantId: params.variantId })
            .select('id', 'name', 'places')
            .all()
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
