# Services

The codebase uses a ServiceOperation pattern for all business logic. Services live in `src/services/` and are organized by domain, such as `users`, `groups`, `cms`, and `events`.

- [The contract](contracts.md): what an entry says, and what is made from it.
- [The files of a service](folder-structure.md)
- [Naming](naming.md): operations, params and data.
- [Sub-operations](sub-operations.md): what a service offers other services, ownership checks and internal calls.
- [Implement factories](implement-factories.md): a whole sub-service for one owner.
- [The caches](caches.md): what a render reads once, and what is kept across requests.
- [Special things](special-things.md): rows addressed by a fixed enum value.

## Key concepts

- **ServiceOperation**: core abstraction defined in `src/services/serviceOperation.ts`. All business logic is wrapped in ServiceOperations, made from the entries of a service's `contract.ts`. See [Sub-operations](sub-operations.md).
- **Server Actions**: client-callable functions created by wrapping ServiceOperations with `makeAction()` from `src/lib/capabilities/makeAction.ts`, in `src/app/_capabilities/`.
- **Server Capabilities**: what a server component calls an operation through, made with `ServerCapabilities.from()` from `src/lib/capabilities/ServerCapabilities.ts`, in `src/app/_capabilities/`. See [Calling services](../../frontend/calling-services.md#server-capabilities).
- **Authorization**: every ServiceOperation made from an entry runs the authorizer of its entry, built with the `Require` chain from `src/auth/authorizer/Require.ts`. See [Authorizers](../authorizers.md).
- **The session is the authorizer's.** An operation's body is not handed the session, so it sees nothing of who asks but the filter its authorizer may hand it, which `.filter()` or `.doubleLevelFilter()` makes from the session. Under `src/services/` nothing may import `ServerSession` or NextAuth's `getServerSession`, which read the session of a request, `@/app/ServerPage` or `RenderCacheServerSession`, which read it for a render, a `serverCapabilities.ts` or the `ServerCapabilities` they are made with, which call an operation with it, or `makeAction` or an `actions.ts` under `@/capabilities/`, which do the same for the session of a request: eslint refuses the import statements, and does not see an `await import()`. A body that needs to know of the caller, such as the id of the user who registers or pays, takes it as a param, and the authorizer checks it against the session: `.userId()` or `.callerId()` where a user is required, `.callerIdOrNone()` where the caller may also be a visitor.
- **Transaction Management**: the `transaction` flag says how a ServiceOperation relates to database transactions. `'OPENS'` means it opens its own: transactions cannot be nested, so the type system and runtime validation prevent calling such an operation from within an existing transaction. `'RUNS_IN'` runs it in the caller's transaction when there is one, and in one of its own otherwise, for an operation of several writes that belong together. `'NONE'`, the default, runs on whatever client it is given.

An operation is declared once, as an entry of `contract.ts`, and its operation, its action and what the frontend imports are made from that entry. Its actions and capabilities are not in the service: they are how the frontend reaches it, as an API route is, and live under `src/app/_capabilities/`, in a tree that mirrors `src/services/`. See `src/services/omegaquotes/` and `src/app/_capabilities/omegaquotes/`.

## A nested call says who it is made for

Every operation says `read: true` or `read: false`, but a forward, which is always a read.

A read writes nothing, itself or through an operation it calls, but for a repair, and the compiler takes only `read: false` where the entry has a data schema or the operation says a `transaction` other than `'NONE'`. A repair puts right what should always be so, through an `internalCall` of an operation that says `read: false`. Most make a row that is missing, with the rows and files it is made of, such as a special paragraph or a standard license, and answer with it as the next read does.

Two reads repair more. `omegaMembershipGroupOperations.readUserLevel` gives a level, through `updateUserLevel`, to a user with no active Omega membership and also to one with several: it infers the level from the admission trials, makes that membership the one active, deletes the trials of a user who has not sat them all, and invalidates the user's session data. `standardImageCollectionOperations.readStandardImage` makes a standard image that is missing, and also deletes one that lies in another collection than the standard one and uploads it anew from its config. Two reads that meet the same missing row at once need not both answer: one may fail on the row the other made, and the next read finds it.

Every operation has `internalCall`, which runs no authorizer. The body of a read is handed nothing of who asks, and calls another operation with `internalCall` alone, so its own authorizer has decided for everything it reads. The body of an operation that is no read is handed `caller`, which stands for whom the operation was entered for and which only `serviceOperation.ts` can open, and chooses for each operation it calls: `fooOperations.bar({ params, caller })` runs bar's authorizer for the session the body's operation was entered with, and none where that was an internal call, and `fooOperations.bar.internalCall({ params })` runs none. A body calls an operation in no other way, but for a forward's, see [defineForward](contracts.md#defineforward).

So an operation says `read: false` for what it writes beyond a repair, itself or through an operation it calls, and never to be handed a `caller` for reads alone: a page that shows what several reads let the session see asks for each itself, through its server capability, as `MailServerNodePage` does, and a read that must have the others judged for the one who asks is a forward.

Whatever is no body, such as an action, a server capability or a test, hands an operation the `session` it calls it for, `Session.empty()` for a visitor. A call that says none of the three is a type error, and nothing of who asks is inherited.

## An example

```typescript
// schemas.ts
export const fooDataFieldSchemas = z.object({ name: z.string().trim().min(2).max(40) })
export const fooParamsFieldSchemas = z.object({ id: z.number() })

// contract.ts
export const fooContract = defineContract('foo', {
  update: {
    params: fooParamsFieldSchemas.pick({ id: true }),
    data: fooDataFieldSchemas.pick({ name: true }),
    authorizer: Require.permission('FOO_ADMIN').or().userId(),
  },
})

// operations.ts
export const fooOperations = {
  update: defineOperation(fooContract.update, {
    read: false,
    authorizerData: async ({ params, prisma }) => {
      const foo = await prisma.foo.findUniqueOrThrow({ where: { id: params.id }, select: { ownerId: true } })
      return { userId: foo.ownerId }
    },
    operation: async ({ params, data, prisma }) => {
      // Business logic here
    },
  }),
} as const

// src/app/_capabilities/foo/actions.ts
export const updateFooAction = makeAction(fooOperations.update)

// src/app/_capabilities/foo/capabilities.ts
export const fooCapabilities = defineCapabilities(fooContract, {
  update: updateFooAction,
})

// src/app/_capabilities/foo/serverCapabilities.ts
export const fooServerCapabilities = ServerCapabilities.from(fooCapabilities, fooOperations)
```

## Logs

Every line that is logged while an operation runs says which, as `service` and `operation`: `events` and `create` for `events.create`. Where one operation calls another, it is the inner one. `serviceOperation.ts` holds the name while it runs the operation and the logger adds it, so a call of `logger` says neither. Work that an operation starts and does not wait for keeps the name, and so does what outlives it in a pool or a timer, such as the next try to reach Redis, which then has nothing to do with the operation. A line of Prisma's debug log for queries of several operations in one has neither.
