import '@ow-server-only'
import { applicationCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { applicationOperations } from '@/services/applications/operations'

export const applicationServerCapabilities = ServerCapabilities.from(applicationCapabilities, applicationOperations)
