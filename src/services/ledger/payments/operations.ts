import '@ow-server-only'
import { paymentContract, paymentCreationContract } from './contract'
import { paymentIncluder } from './constants'
import { stripe } from '@/lib/stripe'
import { ServiceError } from '@/services/error'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { stripeCustomerOperations } from '@/services/stripeCustomers/operations'
import logger from '@/lib/logger'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import type { PaymentProvider } from '@/prisma-generated-pn-types'

export const paymentOperations = {
    /**
     * Creates a payment to be collected through Stripe. Calls no external API, so it can be used
     * in transactions: call `initiate` to actually begin collecting the payment.
     */
    create: paymentCreation('STRIPE').implement(paymentContract.create, {
        ownershipCheck: () => true,
    }),

    /** Creates a manual payment, which succeeds at once with the fees the caller gives and is never collected. */
    createManual: paymentCreation('MANUAL').implement(paymentContract.createManual, {
        ownershipCheck: () => true,
    }),

    /**
     * Calls the external API to begin collecting the payment.
     *
     * @warning Do not call this method for manual payments! It will fail.
     */
    initiate: defineOperation(paymentContract.initiate, {
        authorizerData: ({ params }) => ({ callerId: params.paidById }),
        // This method does not actually open a transaction. However, it cannot be used
        // inside a transaction as it does external API calls which cannot be reversed.
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => {
            const payment = await prisma.payment.findUniqueOrThrow({
                where: {
                    id: params.paymentId,
                },
                select: {
                    funds: true,
                    provider: true,
                    state: true,
                    descriptionLong: true,
                    descriptionShort: true,
                    createdAt: true,
                },
            })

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
                    // The idempotency key makes it so that multiple requests with the
                    // same key return the same result. This is useful in case
                    // initiate payment is accidentally called twice.
                    idempotencyKey: `omegaweb-next-payment-id-${params.paymentId}-created-at-${payment.createdAt.getTime()}`,
                })

                if (paymentIntent.client_secret === null) {
                    throw new ServiceError('UNKNOWN ERROR', 'Noe gikk galt med forespørselen til Stripe.')
                }

                // A cancel may have got in between the read above and this write. Writing only
                // while still PENDING keeps a canceled payment canceled, and the intent made for
                // it is canceled too, so it cannot be paid for something already given up.
                try {
                    return await prisma.payment.update({
                        where: {
                            id: params.paymentId,
                            state: 'PENDING',
                        },
                        data: {
                            stripePayment: {
                                update: {
                                    paymentIntentId: paymentIntent.id,
                                    clientSecret: paymentIntent.client_secret,
                                },
                            },
                            state: 'PROCESSING',
                        },
                        include: paymentIncluder,
                    })
                } catch (error) {
                    if (!(error instanceof PrismaClientKnownRequestError) || error.code !== 'P2025') throw error
                    await stripe.paymentIntents.cancel(
                        paymentIntent.id,
                        {},
                        { idempotencyKey: `omegaweb-next-payment-intent-${paymentIntent.id}-cancel-unstarted` },
                    )
                    throw new ServiceError('BAD PARAMETERS', 'Betalingen ble avbrutt før den kom i gang.')
                }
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
        operation: async ({ prisma, params }) => {
            const payment = await prisma.payment.findUniqueOrThrow({
                where: { id: params.paymentId },
                include: { stripePayment: true },
            })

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

            await prisma.payment.updateMany({
                where: {
                    id: params.paymentId,
                    state: { in: ['PENDING', 'PROCESSING'] },
                },
                data: { state: 'CANCELED' },
            })

            return await prisma.payment.findUniqueOrThrow({
                where: { id: params.paymentId },
                include: paymentIncluder,
            })
        },
    }),
} as const

/**
 * The payment record as its provider makes it. Manual payments are special in that they succeed at
 * once and their fees are given by the caller.
 */
function paymentCreation(provider: PaymentProvider) {
    return defineSubOperation(paymentCreationContract.create, {
        operation: async ({ prisma, params }) => prisma.payment.create({
            data: {
                provider,
                funds: params.funds,

                ...(provider === 'STRIPE' && {
                    state: 'PENDING',
                    stripePayment: {
                        create: {},
                    }
                }),

                ...(provider === 'MANUAL' && {
                    state: 'SUCCEEDED',
                    fees: params.manualFees,
                    manualPayment: {
                        create: {
                            bankAccountNumber: params.bankAccountNumber,
                        },
                    },
                })
            },
            include: paymentIncluder,
        }),
    })
}
