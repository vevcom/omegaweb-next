import '@ow-server-only'
import { licenseCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { licenseOperations } from '@/services/licenses/operations'

export const licenseServerCapabilities = ServerCapabilities.from(licenseCapabilities, licenseOperations)
