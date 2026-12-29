// Stripe's own processing floor, not a general rule - only applies to a payment actually going
// through Stripe. In hundredths of Klinguende Meunt.
export const STRIPE_MINIMUM_PAYMENT_AMOUNT = 50_00

/**
 * How long the write that starts a payment may wait for a connection and take, in milliseconds. Payments of registrations
 * start in the rush when an event opens, and Prisma's own 2 and 5 seconds would turn some of them away.
 */
export const paymentStartTransaction = { maxWait: 30_000, timeout: 30_000 } as const
