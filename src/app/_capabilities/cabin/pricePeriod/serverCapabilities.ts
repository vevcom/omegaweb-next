import '@ow-server-only'
import { cabinPricePeriodCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { cabinPricePeriodOperations } from '@/services/cabin/pricePeriod/operations'

export const cabinPricePeriodServerCapabilities = ServerCapabilities.from(
    cabinPricePeriodCapabilities,
    cabinPricePeriodOperations,
)
