import '@ow-server-only'
import { isPricePeriodReleased } from './isPricePeriodReleased'
import { cabinReleasePeriodOperations } from '@/services/cabin/releasePeriod/operations'
import { ServiceError } from '@/services/error'
import type { ServiceErrorCode } from '@/services/error'
import type { PricePeriod, Prisma } from '@/prisma-generated-pn-types'

/** What is priced by a released period may be booked already, so neither the period nor its prices are changed. */
export async function refuseReleased(
    prisma: Prisma.TransactionClient,
    pricePeriod: Pick<PricePeriod, 'validFrom'>,
    errorCode: ServiceErrorCode,
    message: string,
) {
    const releasePeriod = await cabinReleasePeriodOperations.getCurrentReleasePeriod.internalCall({ prisma })
    if (isPricePeriodReleased(pricePeriod, releasePeriod)) throw new ServiceError(errorCode, message)
}
