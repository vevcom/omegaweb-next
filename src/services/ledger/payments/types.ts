import type { Models, Only, Shape } from '@/prisma/types'

export type ExpandedPayment = Shape<Models.public_Payment, Only<['stripePayment', 'manualPayment']>>
