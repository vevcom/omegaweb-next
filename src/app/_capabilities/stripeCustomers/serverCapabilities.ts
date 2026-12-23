import '@ow-server-only'
import { stripeCustomerCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { stripeCustomerOperations } from '@/services/stripeCustomers/operations'

export const stripeCustomerServerCapabilities = ServerCapabilities.from(
    stripeCustomerCapabilities,
    stripeCustomerOperations,
)
