import '@ow-server-only'
import { productCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { productOperations } from '@/services/shop/product/operations'

export const productServerCapabilities = ServerCapabilities.from(productCapabilities, productOperations)
