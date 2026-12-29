import '@ow-server-only'
import { cabinPricePeriodContract } from './contract'
import { isPricePeriodReleased } from './isPricePeriodReleased'
import { defineOperation } from '@/services/serviceOperation'
import { cabinReleasePeriodOperations } from '@/services/cabin/releasePeriod/operations'
import { ServiceError } from '@/services/error'

export const cabinPricePeriodOperations = {
    create: defineOperation(cabinPricePeriodContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const currentReleaseDate = await cabinReleasePeriodOperations.getCurrentReleasePeriod.internalCall({
                prisma,
            })

            if (isPricePeriodReleased(data, currentReleaseDate)) {
                throw new ServiceError(
                    'BAD DATA',
                    'Kan ikke sette en prisperiode til å være gyldig når datoene allerede er sluppet.'
                )
            }

            const latestPricePeriod = await prisma.pricePeriod.findFirst({
                orderBy: {
                    validFrom: 'desc',
                },
                take: 1,
            })

            if (latestPricePeriod && latestPricePeriod.validFrom >= data.validFrom) {
                throw new ServiceError('BAD DATA', 'Kan ikke sette en prisperiode til å være gyldig før en annen periode.')
            }

            const result = await prisma.pricePeriod.create({
                data: {
                    validFrom: data.validFrom
                }
            })

            if (data.copyPreviousPrices && latestPricePeriod) {
                const products = await prisma.cabinProductPrice.findMany({
                    where: {
                        pricePeriodId: latestPricePeriod.id,
                    }
                })

                await prisma.cabinProductPrice.createMany({
                    data: products.map(product => ({
                        ...product,
                        id: undefined,
                        pricePeriodId: result.id,
                    }))
                })
            }

            return result
        },
    }),

    destroy: defineOperation(cabinPricePeriodContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            const currentReleasePeriod = await cabinReleasePeriodOperations.getCurrentReleasePeriod.internalCall({})

            const pricePeriod = await prisma.pricePeriod.findUniqueOrThrow({
                where: params,
            })

            if (isPricePeriodReleased(pricePeriod, currentReleasePeriod)) {
                throw new ServiceError('BAD PARAMETERS', 'Kan ikke slette en prisperiode som er publisert.')
            }

            return await prisma.pricePeriod.delete({
                where: params,
            })
        }
    }),

    readMany: defineOperation(cabinPricePeriodContract.readMany, {
        read: true,
        operation: async ({ prisma }) => prisma.pricePeriod.findMany({
            orderBy: { validFrom: 'asc' },
        })
    }),

    readPublicPeriods: defineOperation(cabinPricePeriodContract.readPublicPeriods, {
        read: true,
        operation: async ({ prisma }) => {
            const releaseDate = await cabinReleasePeriodOperations.getCurrentReleasePeriod.internalCall({})

            const [currentPeriod, futurePeriods] = await Promise.all([
                prisma.pricePeriod.findFirstOrThrow({
                    where: {
                        validFrom: {
                            lte: new Date(),
                        },
                    },
                    orderBy: {
                        validFrom: 'desc',
                    },
                    take: 1,
                }),
                prisma.pricePeriod.findMany({
                    where: {
                        validFrom: {
                            gt: new Date(),
                        }
                    },
                    orderBy: { validFrom: 'asc' },
                })
            ])

            return [
                currentPeriod,
                ...futurePeriods.filter(period => !releaseDate || isPricePeriodReleased(period, releaseDate)),
            ]
        }
    }),

    readUnreleasedPeriods: defineOperation(cabinPricePeriodContract.readUnreleasedPeriods, {
        read: true,
        operation: async ({ prisma }) => {
            const releaseDate = await cabinReleasePeriodOperations.getCurrentReleasePeriod.internalCall({})
            const pricePeriods = await prisma.pricePeriod.findMany({ orderBy: { validFrom: 'asc' } })
            return pricePeriods.filter(period => !isPricePeriodReleased(period, releaseDate))
        }
    }),

    /**
     * Moves a price period that is not published. It stays after the released dates, as `create`
     * requires of a new one, and between its neighbours, so every day still falls in the period it
     * was priced by.
     */
    update: defineOperation(cabinPricePeriodContract.update, {
        read: false,
        operation: async ({ prisma, data, params }) => {
            const currentReleasePeriod = await cabinReleasePeriodOperations.getCurrentReleasePeriod.internalCall({})

            const pricePeriod = await prisma.pricePeriod.findUniqueOrThrow({
                where: params,
            })

            if (isPricePeriodReleased(pricePeriod, currentReleasePeriod)) {
                throw new ServiceError('BAD PARAMETERS', 'Kan ikke endre en prisperiode som er publisert.')
            }
            if (isPricePeriodReleased(data, currentReleasePeriod)) {
                throw new ServiceError(
                    'BAD DATA',
                    'Kan ikke sette en prisperiode til å være gyldig når datoene allerede er sluppet.'
                )
            }

            const [previous, next] = await Promise.all([
                prisma.pricePeriod.findFirst({
                    where: { id: { not: params.id }, validFrom: { lt: pricePeriod.validFrom } },
                    orderBy: { validFrom: 'desc' },
                }),
                prisma.pricePeriod.findFirst({
                    where: { id: { not: params.id }, validFrom: { gt: pricePeriod.validFrom } },
                    orderBy: { validFrom: 'asc' },
                }),
            ])

            if ((previous && previous.validFrom >= data.validFrom) || (next && next.validFrom <= data.validFrom)) {
                throw new ServiceError(
                    'BAD DATA',
                    'Prisperioden må starte etter perioden før den, og før perioden etter den.'
                )
            }

            return prisma.pricePeriod.update({
                where: params,
                data,
            })
        }
    }),
} as const
