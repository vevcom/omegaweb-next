import '@ow-server-only'
import { cabinProductCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { cabinProductOperations } from '@/services/cabin/product/operations'

export const cabinProductServerCapabilities = ServerCapabilities.from(cabinProductCapabilities, cabinProductOperations)
