# Stripe in development

Payments by card go through [Stripe](https://stripe.com/). You need this page only when you work on them: with the
placeholder keys of `.env.default` the rest of the app runs, and a payment by card fails.

**Use only test keys in development, never the live ones**, since a payment with a live key moves real money.

## Setting it up

There is nothing to install. `npm run docker:dev` starts the `stripe` service of `docker-compose.dev.yml`, which is
the Stripe CLI, beside the app. It needs the keys of a Stripe test environment in `.env`:

1. Set `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to the test keys from the Stripe dashboard.
2. Start the app with `npm run docker:dev`.
3. Read the signing secret, which starts with `whsec_`, from the log of the CLI, in another terminal:

   ```bash
   docker compose --env-file .env --env-file deploy/base/postgres.env -f docker-compose.dev.yml logs stripe
   ```

4. Set `STRIPE_WEBHOOK_SECRET` to it, stop the app and start it again. The containers read `.env` when they are made.

A payment is made with one of [Stripe's test cards](https://docs.stripe.com/testing).

## Why the CLI is needed

Stripe tells the app what became of a payment by calling `/api/stripe-events`, and cannot reach your machine. The
CLI asks Stripe for the events and sends them on to the app inside Docker. Without it Stripe
takes the payment and the app never hears of it.

The route, `src/app/api/stripe-events/route.ts`, checks the signature of every event with `STRIPE_WEBHOOK_SECRET`, so that nobody
but Stripe can say that a payment went through. **A `500` most often means that the secret is not set, or is another
account's.** Handling the event may also have failed, and then the app's log says why.

## What a payment goes through

1. `paymentOperations.create` in `src/services/ledger/payments/operations.ts` makes the payment, `PENDING`. It calls
   nothing outside, so it can stand in a transaction.
2. `paymentOperations.initiate` makes the payment intent at Stripe, and the payment is `PROCESSING`. It cannot stand in
   a transaction, since a call to Stripe is not rolled back.
3. The user confirms the card in the browser, in `src/app/_components/Ledger/Modals/CardPayment.tsx`.
4. The webhook reaches `stripeWebhookCallback` in `src/services/ledger/payments/stripeWebhookCallback.ts`, which sets the
   payment `SUCCEEDED`, `FAILED` or `CANCELED` and advances the ledger transaction that waits for it.

**A payment is never taken as paid by what the browser says**, only by the webhook.

- A refund or a dispute made at Stripe is flagged for an admin on `/admin/ledger-review`.
- What throws is answered with `500`, so that Stripe sends the event again. An event handled twice must therefore do
  no harm.
- A user has one customer at Stripe, which `stripeCustomerOperations.readOrCreate` makes with an idempotency key, so
  that two requests at once are given the same. Stripe repeats its own failure for a key too, so after one the customer
  is asked for once more without it. No lock is held for it, since a call to Stripe would keep the
  transaction and its connection open.
- A payment left waiting is cancelled by the ledger's sweeper, see
  [Background workers](../architecture/workers.md), or when the one who holds the place at the event or the cabin
  booking pays again.
- A deposit by card is at least `STRIPE_MINIMUM_PAYMENT_AMOUNT` in `src/services/ledger/payments/constants.ts`, since Stripe takes
  no smaller payment.

An event of a new type is a new `case` in `stripeWebhookCallback`. A type with none is logged as an error,
`Received unsupported Stripe event type: …`, and answered with `200`. **Those lines are expected in development**: the CLI
is given no list of types, so it sends on every event of the Stripe account, and the app handles only a few.
