import '@ow-server-only'
import { cabinReleasePeriodCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { cabinReleasePeriodOperations } from '@/services/cabin/releasePeriod/operations'

export const cabinReleasePeriodServerCapabilities = ServerCapabilities.from(
    cabinReleasePeriodCapabilities,
    cabinReleasePeriodOperations,
)
