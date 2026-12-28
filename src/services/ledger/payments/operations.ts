import '@ow-server-only'
import { paymentContract } from './contract'
import { paymentStartTransaction } from './constants'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { stripe } from '@/lib/stripe'
import { ServiceError } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import { stripeCustomerOperations } from '@/services/stripeCustomers/operations'
import { loggableError } from '@/prisma/errorCode'
import logger from '@/lib/logger'
import type { Prisma } from '@/prisma-generated-pn-types'

export const paymentOperations = {
    /**
     * Creates a payment to be collected through Stripe. Calls no external API, so it can be used
     * in transactions: call `initiate` to actually begin collecting the payment.
     */
    create: defineOperation(paymentContract.create, {
        read: false,
        operation: async ({ prisma, params }) => expandedPayments(prisma).create({
            provider: 'STRIPE',
            state: 'PENDING',
            funds: params.funds,
            stripePayment: stripePayment => stripePayment.create({}),
        }),
    }),

    /** Creates a manual payment, which succeeds at once with the fees the caller gives and is never collected. */
    createManual: defineOperation(paymentContract.createManual, {
        read: false,
        operation: async ({ prisma, params }) => expandedPayments(prisma).create({
            provider: 'MANUAL',
            state: 'SUCCEEDED',
            funds: params.funds,
            fees: params.manualFees,
            manualPayment: manualPayment => manualPayment.create({ bankAccountNumber: params.bankAccountNumber }),
        }),
    }),

    /**
     * Calls the external API to begin collecting the payment.
     *
     * @warning Do not call this method for manual payments! It will fail.
     */
    initiate: defineOperation(paymentContract.initiate, {
        read: false,
        authorizerData: ({ params }) => ({ callerId: params.paidById }),
        // It cannot be used inside a transaction, as it does external API calls which cannot be reversed.
        transaction: 'OPENS',
        operation: async ({ prisma, params, caller }) => {
            const payment = await prisma8Of(prisma).orm.public.Payment
                .whereUnique({ id: params.paymentId })
                .select('funds', 'provider', 'state', 'descriptionLong', 'descriptionShort', 'createdAt')
                .firstOrThrow()

            if (payment.state !== 'PENDING') {
                throw new ServiceError('BAD PARAMETERS', 'Betalingen har allerede blitt forespurt.')
            }

            if (payment.provider === 'MANUAL') {
                throw new ServiceError('BAD PARAMETERS', 'Manuelle betalinger trenger ikke å startes.')
            }

            if (payment.provider === 'STRIPE') {
                const customerId = params.paidById === undefined
                    ? undefined
                    : (await stripeCustomerOperations.readOrCreate({
                        params: { userId: params.paidById },
                        caller,
                    })).customerId

                const paymentIntent = await stripe.paymentIntents.create({
                    amount: payment.funds,
                    currency: 'nok',
                    description: payment.descriptionLong ?? undefined,
                    statement_descriptor_suffix: payment.descriptionShort ?? undefined,
                    customer: customerId,
                    // Stripe defaults to automatic_async, which may send payment_intent.succeeded before
                    // the charge has the balance transaction the webhook reads the fee from.
                    capture_method: 'automatic',
                    // Stripe allows us to attach arbitrary metadata to payment intents
                    // Currently, we don't use this for anything, but it might be
                    // useful in the future.
                    metadata: {
                        omegawebNextPaymentId: params.paymentId,
                    },
                }, {
                    // Stripe answers a repeated request with the intent it already made.
                    idempotencyKey: `omegaweb-next-payment-id-${params.paymentId}-created-at-${payment.createdAt.getTime()}`,
                })

                if (paymentIntent.client_secret === null) {
                    throw new ServiceError('UNKNOWN ERROR', 'Noe gikk galt med forespørselen til Stripe.')
                }

                // A cancel may have got in between the read above and this write. Writing only
                // while still PENDING keeps a canceled payment canceled, and the intent made for
                // it is canceled too, so it cannot be paid for something already given up.
                const { id: paymentIntentId, client_secret: clientSecret } = paymentIntent
                const started = await prisma.$transaction(async tx => {
                    const { Payment, StripePayment } = prisma8Of(tx).orm.public
                    const count = await Payment
                        .where({ id: params.paymentId, state: 'PENDING' })
                        .updateAndCount({ state: 'PROCESSING' })
                    if (count === 0) return null
                    await orNotFound(
                        StripePayment
                            .whereUnique({ paymentId: params.paymentId })
                            .updateFirst({ paymentIntentId, clientSecret })
                    )
                    return await expandedPayments(tx).whereUnique({ id: params.paymentId }).firstOrThrow()
                }, paymentStartTransaction).catch(async (error: unknown) => {
                    await cancelUnstarted(paymentIntentId)
                    throw error
                })
                if (!started) {
                    await cancelUnstarted(paymentIntentId)
                    throw new ServiceError('BAD PARAMETERS', 'Betalingen ble avbrutt før den kom i gang.')
                }
                return started
            }

            // If we reach here, the payment provider is unknown.
            throw new ServiceError('SERVER ERROR', 'Prøvde å bruke en betalingsleverandør som ikke støttes.')
        },
    }),

    /**
     * Cancels a payment that is still awaiting completion (e.g. an abandoned Stripe checkout).
     * If it's a STRIPE payment with a live payment intent, cancels that too, so a webhook that
     * arrives late can never later mark it SUCCEEDED. A no-op if the payment already reached a
     * terminal state (SUCCEEDED/FAILED/CANCELED) by the time this runs. Fails, leaving the
     * payment as it was, if the intent could not be canceled: the money could still be taken for
     * something the caller is about to give up.
     */
    cancel: defineOperation(paymentContract.cancel, {
        read: false,
        operation: async ({ prisma, params }) => {
            const { Payment } = prisma8Of(prisma).orm.public
            // Before the read, so that an initiation at the same time either finds the payment canceled and
            // cancels the intent it made, or has stored the intent that is read and canceled below.
            await Payment.where({ id: params.paymentId, state: 'PENDING' }).updateAndCount({ state: 'CANCELED' })

            const payment = await Payment
                .whereUnique({ id: params.paymentId })
                .select('provider')
                .include('stripePayment', stripePayment => stripePayment.select('paymentIntentId'))
                .firstOrThrow()

            if (payment.provider === 'STRIPE' && payment.stripePayment?.paymentIntentId) {
                const paymentIntentId = payment.stripePayment.paymentIntentId
                try {
                    await stripe.paymentIntents.cancel(
                        paymentIntentId,
                        {},
                        { idempotencyKey: `omegaweb-next-payment-id-${params.paymentId}-cancel` },
                    )
                } catch (error) {
                    // Stripe refuses to cancel an intent that is already final. That is fine when
                    // it is canceled. A succeeded one is about to be reported by the webhook, and
                    // one still open could be paid later, so neither may be written off here.
                    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId).catch(() => null)
                    if (paymentIntent?.status === 'succeeded') {
                        throw new ServiceError('BAD PARAMETERS', 'Betalingen er allerede gjennomført.')
                    }
                    if (paymentIntent?.status !== 'canceled') {
                        logger.error(`Could not cancel Stripe payment intent for payment ${params.paymentId}`, { error })
                        throw new ServiceError('SERVER ERROR', 'Betalingen kunne ikke avbrytes hos Stripe. Prøv igjen.')
                    }
                }
            }

            await Payment.where({ id: params.paymentId, state: 'PROCESSING' }).updateAndCount({ state: 'CANCELED' })

            return await expandedPayments(prisma).whereUnique({ id: params.paymentId }).firstOrThrow()
        },
    }),
} as const

/** Cancels an intent that no payment here has stored, so that it cannot be paid. Logs a failure and never throws. */
async function cancelUnstarted(paymentIntentId: string) {
    await stripe.paymentIntents.cancel(
        paymentIntentId,
        {},
        { idempotencyKey: `omegaweb-next-payment-intent-${paymentIntentId}-cancel-unstarted` },
    ).catch((error: unknown) => {
        logger.error(`Could not cancel the unstarted payment intent ${paymentIntentId}`, { error: loggableError(error) })
    })
}

/** The payments with what {@link ExpandedPayment} holds of them, for a read as for a write. */
export function expandedPayments(prisma: Prisma.TransactionClient) {
    return prisma8Of(prisma).orm.public.Payment.include('stripePayment').include('manualPayment')
}
