import '@ow-server-only'
import { shopCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { shopOperations } from '@/services/shop/shop/operations'

export const shopServerCapabilities = ServerCapabilities.from(shopCapabilities, shopOperations)
