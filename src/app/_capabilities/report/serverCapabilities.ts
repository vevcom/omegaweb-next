import '@ow-server-only'
import { reportCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { reportOperations } from '@/services/report/operations'

export const reportServerCapabilities = ServerCapabilities.from(reportCapabilities, reportOperations)
