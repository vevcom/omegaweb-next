import { POST } from '@/app/api/stripe-events/route'
import logger from '@/lib/logger'
import { stripe } from '@/lib/stripe'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import Stripe from 'stripe'

const secret = 'whsec_test'
const payload = JSON.stringify({ type: 'payment_intent.succeeded', data: { object: { id: 'pi_test' } } })

beforeEach(() => {
    jest.replaceProperty(process, 'env', { ...process.env, STRIPE_WEBHOOK_SECRET: secret })
})

afterEach(() => {
    jest.restoreAllMocks()
})

test.each([
    ['that is wrong', stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_other' })],
    ['that is none', 'hemmelig'],
])('an event with a signature %s is refused with a warning that has no stack', async (_, signature) => {
    const { warn, error } = logged()

    expect((await send(signature)).status).toBe(500)

    expect(error.mock.calls).toEqual([])
    expect(warn.mock.calls).toEqual([
        ['Refused a Stripe webhook callback by its signature', { error: expect.stringContaining('signature') }],
    ])
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/hemmelig|pi_test/)
})

test('an event that cannot be handled is logged as an error, with the error itself', async () => {
    const away = new Stripe.errors.StripeConnectionError({ message: 'No answer', type: 'api_error' })
    jest.spyOn(stripe.paymentIntents, 'retrieve').mockRejectedValue(away)
    const { warn, error } = logged()

    expect((await send(stripe.webhooks.generateTestHeaderString({ payload, secret }))).status).toBe(500)

    expect(warn.mock.calls).toEqual([])
    expect(error.mock.calls).toEqual([['An error occurred in Stripe webhook callback', { error: away }]])
})

function send(signature: string) {
    return POST(new Request('http://localhost/api/stripe-events', {
        method: 'POST', body: payload, headers: { 'stripe-signature': signature },
    }))
}

function logged() {
    return {
        warn: jest.spyOn(logger, 'warn').mockImplementation(() => logger),
        error: jest.spyOn(logger, 'error').mockImplementation(() => logger),
    }
}
