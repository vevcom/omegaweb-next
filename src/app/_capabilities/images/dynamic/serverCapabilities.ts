import '@ow-server-only'
import { dynamicImageCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'

export const dynamicImageServerCapabilities = ServerCapabilities.from(dynamicImageCapabilities, dynamicImageOperations)
