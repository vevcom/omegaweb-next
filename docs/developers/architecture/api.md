# The API

Programs that are not the website, such as the kiosk of a shop, reach the services through the routes under
`src/app/api/v1/`. The website itself never uses them: a page calls operations through server
capabilities and a client component calls actions, see [Calling services](../frontend/calling-services.md).

**A route of the API is a service operation and nothing more.** `apiHandler.apiKey` from
`src/app/api/apiHandler.ts` makes the route of an operation, run with the session of the API key, so the
operation's schemas check the input and its authorizer decides who may call it. A route holds no business logic, no
authorization and no schema of its own. The whole of `src/app/api/v1/shops/route.ts` is

```ts
import { apiHandler } from '@/api/apiHandler'
import { shopOperations } from '@/services/shop/shop/operations'

export const GET = apiHandler.apiKey({
    serviceOperation: shopOperations.readMany,
})
```

## The handlers

`apiHandler` holds a handler for each place a session comes from. **The handler says who is calling, and the operation's
authorizer whether they may**, so a route takes the handler of its caller also when its operation is open to all. There
is no default, and a route gives no session of its own.

| The handler | The session |
|---|---|
| `apiHandler.apiKey` | The API key's, or the default permissions without one |
| `apiHandler.cookie` | That of the session cookie of the domain that is asked |
| `apiHandler.logout` | No one's, but it knows the login session that the cookie is of |
| `apiHandler.ownToken` | No one's: the caller is known by a token of the protocol's own, which the route hands to the operation |
| `apiHandler.status` | That of a signed in user who sends no `Authorization` header, and no one's for anyone else |

A session from another place is one more attribute of `apiHandler`, made there with `buildApiHandler` and named for where
the session comes from. No handler is made anywhere else.

### Where a route is served

A route is served on every domain. One with `servedOn: 'auth-domain'`, the option `serverPage` has for a page, answers
only on the domain that signs users in, see [Authentication](authentication.md). On any other it is `404` before
anything else runs, and never a redirect. Every route of the OIDC provider has it.

## The key

A request carries an API key as the whole value of the `Authorization` header, with no `Bearer` before it:

```bash
curl http://omegaweb.localhost:3000/api/v1/shops -H 'Authorization: id=<id>&key=<key>'
```

Keys are made on `/admin/api-keys` by a user with the permission `APIKEY_ADMIN`. The key is shown once, when it is
made, since the database holds it only hashed and encrypted. The seed makes none, so make one in development too.

A new key is active and has no permissions of its own. Its permissions, and when it expires, are set on the key's
own page.

**A key is no user.** `ServerSession.fromApiKey` in `src/auth/session/ServerSession.ts` gives a session with the
default permissions and the key's own, no user and no memberships. So an authorizer that asks for a user or a
group refuses every key, and an operation meant for the API is let through by a permission.

| The request has | The answer |
|---|---|
| No key | It runs with the default permissions alone, and is refused as `UNAUTHENTICATED` where they are not enough |
| A header that is not `id=<number>&key=<key>` | `BAD PARAMETERS` |
| A key that is unknown, wrong, inactive or expired | `INVALID API KEY` |
| A key without the permission the operation needs | `UNAUTHORIZED` |

## Answers

A success is `200` with what the operation returned as JSON, and `null` when it returns nothing. Amounts of money
are whole numbers of øre.

A failure has the status of its error code, from `errorCodes` in `src/services/error.ts`, and a body of the code
and its messages. A message about one field carries its `path`:

```json
{ "errorCode": "BAD DATA", "errors": [{ "path": ["products"], "message": "Du må velge minst ett produkt." }] }
```

- What the operation's schemas refuse is `BAD DATA` when it is in the body, and `BAD PARAMETERS` when it is in the
  path or the query. A body that is not JSON is `BAD DATA` too. Both codes are `400`.
- A body the schemas let through may still be refused by the operation, with any code: a purchase of a product the
  shop does not sell is `BAD PARAMETERS`, though the product is in the body. So do not read from the code alone which
  part of the request was wrong.
- Read the body of a failure as JSON whatever its `Content-Type` says: `apiHandler` sets none on a failure.
- An error that is no service error is logged, and answered as `UNKNOWN ERROR` without its message.

## Requests sent twice

`POST /api/v1/purchases` takes an `Idempotency-Key` header of 16 to 255 characters, new for each purchase meant and
the same each time that purchase is sent. A purchase already made is then answered with its first result and not
charged again, and the same key with another body is refused as `DUPLICATE`. Always send it: without the header the
purchase is made as many times as it is sent.

- A key that is shorter or longer than that is refused as `BAD PARAMETERS`, and nothing is bought.
- A key is forgotten when it is 24 hours old, `retryGuardKeptMs` in `src/services/retryGuard.ts`. Sent again after
  that, it is a new purchase and is charged again, so a client must not try for longer.

See [An act sent twice](../conventions/concurrency.md#an-act-sent-twice).

## The routes

Each route is a folder under `src/app/api/v1/`, and its `route.ts` names the operation behind each method. What a route
takes and answers is in three places:

- **The permission and the body** are in the operation's entry in the `contract.ts` of its service. `authorizer` is the
  permission a key needs, and `data` is the body, picked from the fields in the `schemas.ts` beside it.
- **What the address holds** is in `route.ts`: `params` reads the path, and `query` the query string. Read it there and not
  in the contract, whose entry may take more than the route does. `GET /api/v1/users` finds a user by `studentCard` alone, and
  refuses a request without it, while its operation can find one by other fields too.
- **The answer** is what the operation returns in `operations.ts`, or `result` in the contract where the entry has one.

So `src/app/api/v1/purchases/route.ts` names `purchaseOperations.createByStudentCard`, and its entry is in
`src/services/shop/purchase/contract.ts`.

### A purchase

`POST /api/v1/purchases` charges the owner of a student card, and shows how the parts fit together:

```json
{ "shopId": 1, "studentCard": "<what the reader gives>", "products": [{ "id": 3, "quantity": 2 }] }
```

A product may stand in the list only once, with its quantity. The answer is `purchaseResultSchema` in
`src/services/shop/purchase/schemas.ts`, where `price` is the price of one:

```json
{
    "remainingBalance": 12500,
    "user": { "id": 7, "username": "harambe", "firstname": "Harambe", "lastname": "Gorilla" },
    "productList": [{ "productId": 3, "quantity": 2, "price": 1500 }]
}
```

It is the owner of the card who must be allowed to shop there, not the key. Beside what the key and the schemas are
refused for, a purchase is refused for these:

| What is wrong | The answer |
|---|---|
| The card is no user's, or an archived user's | `NOT FOUND` |
| The shop does not exist | `NOT FOUND` |
| The shop is not visible to the owner of the card | `UNAUTHORIZED` |
| The shop has no ledger account to be paid into, which an admin must give it | `SERVER ERROR` |
| The shop does not sell one of the products, or has it off sale | `BAD PARAMETERS` |
| The owner has too little money | `INSUFFICIENT FUNDS` |
| The account of the owner or of the shop is frozen | `ACCOUNT FROZEN` |

The purchase runs in one transaction, so a refused one buys nothing and charges nothing, also when only one of its
products is refused.

### What no schema says

- `POST /api/v1/users` sends the new user an invitation by email.
- `GET /api/v1/users` answers `{ balance, user }`, the balance beside the owner of the card.
- `GET /api/v1/products` answers `NOT FOUND` for a product that is unknown, and for one the shop does not sell or has off
  sale.
- An archived user is read as if there were none, so both `GET` routes of a user answer `NOT FOUND`.
- A list leaves out what the key may not see, and is not refused. So without the permission for every shop, `GET /api/v1/shops`
  gives only the shops whose visibility requires no group, since a key has no memberships.

### The image of a product or a user

An answer holds no address of an image, but the names of its files. The `image` the two `GET` routes give of a user is the
image itself, the default profile image when they have none of their own. The `image` of a product is a cms image, which holds the image
in an `image` of its own, `null` when none is picked.

A file is fetched from `/store/images/<name>`, with no key:

| The name | The file |
|---|---|
| `processedFiles.fsLocationTinySize`, and the same for `Micro`, `Small`, `Medium`, `Large` and `Huge` | The image made smaller, as AVIF. All but `Tiny` may be `null`, and then another size is used |
| `fsLocationOriginal` | The file as it was uploaded |

`processedFiles` is `null` until the smaller files are made, and always for an image whose `type` is `SVG`, which is
shown by its original. Until they are made, `placeholderDataUrl` is a small blurred picture to show. The sizes are
`imageSizes` in `src/services/images/subservice/constants.ts`. See
[What happens to an upload](images.md#what-happens-to-an-upload) for how the files are made, and [The store](store.md) for
how they are kept.

## Adding a route

1. Write the operation as any other, with an authorizer a permission can pass, see
   [Services](services/index.md) and [Authorizers](authorizers.md).
2. Add `route.ts` under `src/app/api/v1/`, exporting `apiHandler.apiKey({ serviceOperation })` as the method it answers.
3. An operation with params is given them by `params`, from the parts of the path, or by `query`, from the query
   string, never both. `src/app/api/v1/products/route.ts` uses `query`, and
   `src/app/api/v1/users/[username]/route.ts` uses `params`. The body is the operation's data.
4. An act that must be done once has `retryGuard: true` in its contract.

Query parameters are text, so a route turns one into the type its schema wants, as the products route does with
`Number(shopId)`.

## Routes that are not the API

These answer a protocol or a service of ours, and need no API key:

- `/api/health` answers `OK`, for the healthcheck.
- `/api/status` lists what there is to know of whether the site works, see [The status of the site](status.md). It takes a
  session or the status key, and gives a visitor only what is open.
- `/api/stripe-events` takes the webhooks of Stripe, see [Stripe in development](../getting-started/stripe.md).
- `/api/auth/`, `/api/sso/` and `/api/oidc/` sign users in, see [Authentication](authentication.md).
- `/api/chat/appservice/` is what the chat's homeserver calls, see [Chat](chat.md).
