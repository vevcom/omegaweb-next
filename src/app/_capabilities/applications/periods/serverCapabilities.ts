import '@ow-server-only'
import { applicationPeriodCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { applicationPeriodOperations } from '@/services/applications/periods/operations'

export const applicationPeriodServerCapabilities = ServerCapabilities.from(
    applicationPeriodCapabilities,
    applicationPeriodOperations,
)
