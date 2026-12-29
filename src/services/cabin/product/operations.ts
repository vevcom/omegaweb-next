import '@ow-server-only'

import { cabinProductContract } from './contract'
import { cabinProductPriceIncluder } from './constants'
import { cabinReleasePeriodOperations } from '@/services/cabin/releasePeriod/operations'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { cabinPricePeriodOperations } from '@/services/cabin/pricePeriod/operations'
import { isPricePeriodReleased } from '@/services/cabin/pricePeriod/isPricePeriodReleased'
import type { PricePeriod, Prisma } from '@/prisma-generated-pn-types'

export const cabinProductOperations = {

    create: defineOperation(cabinProductContract.create, {
        read: false,
        operation: ({ prisma, data }) => prisma.cabinProduct.create({
            data,
        })
    }),

    update: defineOperation(cabinProductContract.update, {
        read: false,
        operation: ({ prisma, params, data }) => prisma.cabinProduct.update({
            where: params,
            data,
        })
    }),

    createPrice: defineOperation(cabinProductContract.createPrice, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await refuseReleased(await prisma.pricePeriod.findUniqueOrThrow({
                where: {
                    id: data.pricePeriodId,
                }
            }))

            const result = await prisma.cabinProductPrice.create({
                data: {
                    ...data,
                    cabinProductId: params.cabinProductId,
                }
            })

            return result
        }
    }),

    /** Corrects a price nobody can have booked by yet, since its period is not released. */
    updatePrice: defineOperation(cabinProductContract.updatePrice, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const where = { id: params.cabinProductPriceId }
            await refuseReleasedPrice(prisma, where)

            return prisma.cabinProductPrice.update({ where, data })
        }
    }),

    destroyPrice: defineOperation(cabinProductContract.destroyPrice, {
        read: false,
        operation: async ({ prisma, params }) => {
            const where = { id: params.cabinProductPriceId }
            await refuseReleasedPrice(prisma, where)

            return prisma.cabinProductPrice.delete({ where })
        }
    }),

    readMany: defineOperation(cabinProductContract.readMany, {
        read: true,
        operation: ({ prisma }) => prisma.cabinProduct.findMany({
            include: cabinProductPriceIncluder,
            orderBy: { id: 'asc' },
        }),
    }),

    readActive: defineOperation(cabinProductContract.readActive, {
        read: true,
        operation: async ({ prisma }) => {
            const pricePeriods = await cabinPricePeriodOperations.readPublicPeriods.internalCall({})

            return await prisma.cabinProduct.findMany({
                where: {
                    CabinProductPrice: {
                        some: {
                            pricePeriodId: {
                                in: pricePeriods.map(period => period.id)
                            }
                        }
                    }
                },
                include: cabinProductPriceIncluder,
                orderBy: { id: 'asc' },
            })
        },
    }),

    read: defineOperation(cabinProductContract.read, {
        read: true,
        operation: ({ prisma, params }) => prisma.cabinProduct.findUniqueOrThrow({
            where: params,
            include: cabinProductPriceIncluder,
        })
    }),
} as const

async function refuseReleasedPrice(prisma: Prisma.TransactionClient, where: { id: number }) {
    const { PricePeriod } = await prisma.cabinProductPrice.findUniqueOrThrow({
        where,
        select: { PricePeriod: true },
    })
    await refuseReleased(PricePeriod)
}

async function refuseReleased(pricePeriod: PricePeriod) {
    const releasePeriod = await cabinReleasePeriodOperations.getCurrentReleasePeriod.internalCall({})
    if (isPricePeriodReleased(pricePeriod, releasePeriod)) {
        throw new ServiceError('BAD PARAMETERS', 'Kan ikke endre prisene på et produkt som er sluppet')
    }
}
