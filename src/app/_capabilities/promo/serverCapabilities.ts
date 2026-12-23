import '@ow-server-only'
import { promoCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { promoOperations } from '@/services/promo/operations'

export const promoServerCapabilities = ServerCapabilities.from(promoCapabilities, promoOperations)
