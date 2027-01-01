import { stripe } from '@/lib/stripe'
import { stripeWebhookCallback } from '@/services/ledger/payments/stripeWebhookCallback'
import logger from '@/lib/logger'
import Stripe from 'stripe'

export async function POST(req: Request) {
    if (!process.env.STRIPE_WEBHOOK_SECRET) {
        return new Response('Invalid server-side configuration.', { status: 500 })
    }

    const stripeSignature = req.headers.get('stripe-signature')
    const body = await req.text()

    if (!stripeSignature) {
        return new Response('Stripe signature missing.', { status: 400 })
    }

    try {
        const event = stripe.webhooks.constructEvent(body, stripeSignature, process.env.STRIPE_WEBHOOK_SECRET)
        return await stripeWebhookCallback(event)
    } catch (error) {
        if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
            // Anyone can send one. It is still told of, since it is also what a wrong secret of ours gives.
            logger.warn('Refused a Stripe webhook callback by its signature', { error: error.message })
        } else {
            logger.error('An error occurred in Stripe webhook callback', { error })
        }
        return new Response('A server-side error occurred.', { status: 500 })
    }
}
