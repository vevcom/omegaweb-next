import '@ow-server-only'
import { eventVariantInternalContract } from './contract'
import { eventQuotaOperations } from '@/services/events/quotas/operations'
import { eventSlotOperations } from '@/services/events/slots/operations'
import { registeredForVariant } from '@/services/events/registration/registeredFor'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { changedFields } from '@/lib/changedFields'
import { ServiceError } from '@/services/error'
import { defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { SlotChange } from '@/services/events/slots/types'

type VariantPeriods = {
    registrationStart: Date,
    registrationEnd: Date,
    takesPayment: boolean,
    price?: number | null,
    paymentStart?: Date | null,
    paymentEnd?: Date | null,
}

/** Passes the values the variant will have, so a partial update is judged whole. */
function assertValidVariant(variant: VariantPeriods) {
    if (variant.registrationStart > variant.registrationEnd) {
        throw new ServiceError('BAD PARAMETERS', 'Påmeldingen må jo starte før den slutter')
    }
    if (!variant.takesPayment) return
    if (!variant.price) {
        throw new ServiceError('BAD PARAMETERS', 'En variant som tar betaling må ha en pris')
    }
    if (!variant.paymentStart || !variant.paymentEnd) {
        throw new ServiceError('BAD PARAMETERS', 'Betalingsdatoer må settes når varianten tar betaling')
    }
    if (variant.paymentStart > variant.paymentEnd) {
        throw new ServiceError('BAD PARAMETERS', 'Betalingen må jo starte før den slutter')
    }
}

/** What a variant that does not take payment holds in the payment fields. */
const unpaidVariant = { price: null, paymentStart: null, paymentEnd: null, requeueUnpaidRegistrations: false }

/*
 * The writes of the variants. They change the variants and their quotas and nothing else: whoever
 * calls them holds `lockEvent` and puts the registrations where they then belong once it is done,
 * and checks that the event is still seen by someone. `eventOperations.saveSetup` does.
 */

/** Creates a variant last in the order of its event. */
const create = defineSubOperation(eventVariantInternalContract.create, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data }) => {
        assertValidVariant(data)
        const { EventVariant } = prisma8Of(prisma).orm.public
        const last = await EventVariant
            .where({ eventId: params.eventId })
            .select('order')
            .orderBy(({ order }) => order.desc())
            .first()
        return await EventVariant.create({
            eventId: params.eventId,
            order: (last?.order ?? -1) + 1,
            name: data.name,
            description: data.description,
            registrationType: data.registrationType,
            registrationStart: data.registrationStart,
            registrationEnd: data.registrationEnd,
            takesPayment: data.takesPayment,
            ...(data.takesPayment
                ? {
                    price: data.price,
                    paymentStart: data.paymentStart,
                    paymentEnd: data.paymentEnd,
                    requeueUnpaidRegistrations: data.requeueUnpaidRegistrations,
                }
                : unpaidVariant),
        })
    },
})

/**
 * Changes a variant. One that ends up taking no payment loses its price and payment period. The
 * registration type of a variant with registrants stays, since they hold their places by it.
 */
const update = defineSubOperation(eventVariantInternalContract.update, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data }) => {
        const { EventVariant } = prisma8Of(prisma).orm.public
        const saved = EventVariant.whereUnique({ id: params.id })
        const variant = await saved.firstOrThrow()
        const resulting = { ...variant, ...data }
        assertValidVariant(resulting)
        if (resulting.registrationType !== variant.registrationType
            && await hasRegistrants(prisma, params.id)) {
            throw new ServiceError(
                'BAD PARAMETERS',
                'Varianten har påmeldte, så påmeldingstypen kan ikke endres. '
                + 'Meld dem av først, eller legg til en ny variant med den andre typen.'
            )
        }

        return await orNotFound(saved.updateFirst({ ...data, ...(resulting.takesPayment ? {} : unpaidVariant) }))
    },
})

/** Removes a variant and its quotas, once no one is registered to it or waiting for it. */
const destroy = defineSubOperation(eventVariantInternalContract.destroy, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params }) => {
        const saved = prisma8Of(prisma).orm.public.EventVariant.whereUnique({ id: params.id }).select('id')
        const variant = await saved.include('quotas', quotas => quotas.select('id')).firstOrThrow()
        if (await hasRegistrants(prisma, params.id)) {
            throw new ServiceError('BAD PARAMETERS', 'Varianten har påmeldte. Meld dem av før du fjerner den.')
        }

        for (const quota of variant.quotas) {
            await eventQuotaOperations.internal.destroy.internalCall({ prisma, params: { id: quota.id } })
        }
        await orNotFound(saved.deleteFirst())
    },
})

/** Puts the variants of an event in the order given, which must name each of them once. */
const reorder = defineSubOperation(eventVariantInternalContract.reorder, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data }) => {
        const { EventVariant } = prisma8Of(prisma).orm.public
        const variants = await EventVariant.where({ eventId: params.eventId }).select('id', 'order').all()
        const given = new Set(data.variantIds)
        if (given.size !== data.variantIds.length || given.size !== variants.length
            || !variants.every(variant => given.has(variant.id))) {
            throw new ServiceError('BAD PARAMETERS', 'Rekkefølgen må nevne hver variant i arrangementet én gang.')
        }

        const moved = data.variantIds
            .map((variantId, order) => ({ variantId, order }))
            .filter(({ variantId, order }) => variants.find(variant => variant.id === variantId)?.order !== order)
        for (const { variantId, order } of moved) await EventVariant.where({ id: variantId }).updateAndCount({ order })
    },
})

/**
 * Makes the variants of an event the ones given, each with the quotas and schedule given, in the
 * order given: creates those without an id, changes those with one and removes the ones left out,
 * which is refused where someone is registered. A variant given as it is already is left alone.
 * Returns the ids of the variants, in order, and what new slots did to those who held one.
 */
const saveSetup = defineSubOperation(eventVariantInternalContract.saveSetup, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data }): Promise<{ variantIds: number[], slotChanges: SlotChange[] }> => {
        const existing = await prisma8Of(prisma).orm.public.EventVariant.where({ eventId: params.eventId }).all()
        const keptIds = data.variants.flatMap(variant => (variant.id === undefined ? [] : [variant.id]))
        if (!keptIds.every(id => existing.some(variant => variant.id === id))) {
            throw new ServiceError('BAD PARAMETERS', 'Varianten hører ikke til arrangementet.')
        }

        for (const variant of existing) {
            if (!keptIds.includes(variant.id)) await destroy.internalCall({ prisma, params: { id: variant.id } })
        }
        const variantIds: number[] = []
        const slotChanges: SlotChange[] = []
        for (const { id, quotas, slotSchedule, slotPlacing, ...fields } of data.variants) {
            const known = existing.find(variant => variant.id === id)
            const changes = known ? changedFields(known, fields) : {}
            if (known && Object.keys(changes).length > 0) {
                await update.internalCall({ prisma, params: { id: known.id }, data: changes })
            }
            const variantId = known?.id ?? (await create.internalCall({ prisma, params, data: fields })).id
            await eventQuotaOperations.internal.saveSetup.internalCall({ prisma, params: { variantId }, data: { quotas } })
            slotChanges.push(...await eventSlotOperations.internal.saveSchedule.internalCall({
                prisma,
                params: { variantId },
                data: { schedule: slotSchedule, placing: slotPlacing },
            }))
            variantIds.push(variantId)
        }
        await reorder.internalCall({ prisma, params, data: { variantIds } })
        return { variantIds, slotChanges }
    },
})

export const eventVariantOperations = {
    internal: {
        create,
        update,
        destroy,
        reorder,
        saveSetup,
    },
} as const

/** Whether someone is registered to the variant, seated or waiting. */
async function hasRegistrants(prisma: PrismaPossibleTransaction<false>, variantId: number) {
    return await prisma8Of(prisma).orm.public.EventRegistration
        .where(registeredForVariant(variantId))
        .select('id')
        .first() !== null
}
