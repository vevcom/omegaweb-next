# Services

The codebase uses a ServiceOperation pattern for all business logic. Services live in `src/services/` and are organized by domain, such as `users`, `groups`, `cms`, and `events`.

- [The contract](contracts.md): what an entry says, and what is made from it.
- [The files of a service](folder-structure.md)
- [Naming](naming.md): operations, params and data.
- [Sub-operations](sub-operations.md): what a service offers other services, ownership checks and internal calls.
- [Implement factories](implement-factories.md): a whole sub-service for one owner.
- [Special things](special-things.md): rows addressed by a fixed enum value.

## Key concepts

- **ServiceOperation**: core abstraction defined in `src/services/serviceOperation.ts`. All business logic is wrapped in ServiceOperations, made from the entries of a service's `contract.ts`. See [Sub-operations](sub-operations.md).
- **Server Actions**: client-callable functions created by wrapping ServiceOperations with `makeAction()` from `src/services/serverAction.ts`, in `src/app/_capabilities/`.
- **Authorization**: every ServiceOperation made from an entry runs the authorizer of its entry, built with the `Require` chain from `src/auth/authorizer/Require.ts`. See [Authorizers](../authorizers.md).
- **The session is the authorizer's.** An operation's body is not handed the session, so it sees nothing of who asks but the filter its authorizer may hand it, which `.filter()` or `.doubleLevelFilter()` makes from the session. Under `src/services/` only `serverAction.ts` may import `ServerSession` or NextAuth's `getServerSession`, and nothing may import `@/app/ServerPage`, which reads the session for a page, and only the log of the Prisma client may import `getContext`: eslint refuses the rest. A body that needs to know of the caller, such as the id of the user who registers or pays, takes it as a param, and the authorizer checks it against the session: `.userId()` or `.callerId()` where a user is required, `.callerIdOrNone()` where the caller may also be a visitor.
- **Transaction Management**: the `transaction` flag says how a ServiceOperation relates to database transactions. `'OPENS'` means it opens its own: transactions cannot be nested, so the type system and runtime validation prevent calling such an operation from within an existing transaction. `'RUNS_IN'` runs it in the caller's transaction when there is one, and in one of its own otherwise, for an operation of several writes that belong together. `'NONE'`, the default, runs on whatever client it is given.

An operation is declared once, as an entry of `contract.ts`, and its operation, its action and what the frontend imports are made from that entry. Its actions and capabilities are not in the service: they are how the frontend reaches it, as an API route is, and live under `src/app/_capabilities/`, in a tree that mirrors `src/services/`. See `src/services/omegaquotes/` and `src/app/_capabilities/omegaquotes/`.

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
```
