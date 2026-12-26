import '@ow-server-only'
import { dotFreezePeriodCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { dotFreezePeriodOperations } from '@/services/dots/freezePeriods/operations'

export const dotFreezePeriodServerCapabilities = ServerCapabilities.from(
    dotFreezePeriodCapabilities,
    dotFreezePeriodOperations,
)
