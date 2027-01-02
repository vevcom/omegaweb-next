# The files of a service

Each service domain follows a standard file layout. See `src/services/omegaquotes/` as the canonical example:

```
src/services/[domain]/
├── auth.ts         # Authorizers several entries share, if needed
├── constants.ts    # Domain constants and config values: env vars, field selections
├── contract.ts     # defineContract(): the schemas and the authorizer of each operation, and defineSubContract() for what its owners implement and for its internal ones
├── implement.ts    # The factory of a sub-service other services build on
├── lib.ts          # The helpers that need no database and nothing of the server, exported as `{ ... } as const`
├── operations.ts   # defineOperation() and defineSubOperation() calls, exported as `{ ... } as const`
├── schemas.ts      # Plain Zod schemas: the field objects the contract picks from
├── suboperations.ts # What several operations do in their own transaction, such as taking its locks, if needed
├── types.ts        # TypeScript types specific to this domain, and nothing else, if needed
└── fooMail.tsx     # implementSystemMail(): the operations of one system mail the domain sends, if any

src/app/_capabilities/[domain]/
├── actions.ts            # 'use server': makeAction() wrappers, one per operation
├── capabilities.ts       # defineCapabilities(): the contract joined with its actions, for the frontend
├── clientCapabilities.ts # 'use client': ClientCapabilities.from(fooCapabilities), what is stepped down in, where one is needed
└── serverCapabilities.ts # server only: ServerCapabilities.from(fooCapabilities, fooOperations), what a server component calls, where one does
```

## Where a helper goes

**What belongs to one service lives in that service's folder.** `src/lib/` holds only what knows of no single service, such as dates, paging and the sites, and the clients of things outside the site, such as Feide and the mail server.

**`lib.ts`** holds the helpers of a service that need no database and nothing that runs only on the server, so everyone may import it, the pages too. It exports one object, named as the service's operations object is: `visibilityOperations` gives `visibilityLib`. A function is named for what it does within the service and does not repeat the service's name, since the object's name says it: `docsLib.href`, not `docsLib.docsHref`. The functions stand below the object:

```typescript
// src/services/visibility/lib.ts
export const visibilityLib = {
    conditionKey,
} as const

function conditionKey(condition: VisibilityCondition) {
    // ...
}

// where it is used
import { visibilityLib } from '@/services/visibility/lib'
visibilityLib.conditionKey(condition)
```

- Plain data goes to `constants.ts` and a type to `types.ts`, not to `lib.ts`.
- It imports `constants.ts`, `types.ts`, `schemas.ts` and `lib.ts`, of its own service or another, the `routes.ts` of the pages, and `src/lib/`. It never imports operations, the Prisma client or a file that runs only on the server, since a client component that imports one helper gets all that `lib.ts` imports.
- ESLint refuses at once an import of any other file of the app, but for a type, the generated Prisma types and `store/paths`. It does not see an `await import()`; the test below does.
- `tests/services/serviceLibs.test.ts` follows what each `lib.ts` imports when it runs, through the files of the app all the way down. It refuses `@ow-server-only`, Node's modules, the Prisma client and what it cannot follow, and says the chain of files that leads there. It also refuses a package that is not in its `browserPackages`, so a package that runs in a browser is added there when a `lib.ts` first reaches it. A file that reads the environment without an import is not seen by it: in a browser such a value is empty.
- A sub-service, such as `images/subservice/`, has a `lib.ts` of its own, so a page loads only the part it uses.

A helper that takes no Prisma client and needs nothing that runs only on the server belongs in `lib.ts`, also when only `operations.ts` uses it. One that runs only on the server does not.

## When a service has capabilities

A service has a `capabilities.ts` when a page or a client component reaches it through a capability, a `serverCapabilities.ts` when a server component calls one of its operations, and a `clientCapabilities.ts` when a page or a component hands its capabilities to a sub-service's component, or `useAction`, `useAllowed` or a paging takes one of them, and otherwise none, see [Forms](../../frontend/forms/index.md).

A service only server code calls has none, such as `auth/feideAccounts`, whose operations NextAuth's adapter and callbacks call with `internalCall`. In a service that has one, an entry only server code calls is given no action. Its capability is still there, so a page can ask its authorizer, as the event page does with the events' `connectToLedgerAccount`, which `saveSetup` calls to link the account an event is paid into. A server component calls such an entry through the server capabilities, as the pages that show the notification channels of `careers` and `chat` do.

## Rules

- **`constants.ts`**: not `ConfigVars.ts` or any other name
- **`operations.ts`** and **`lib.ts`**: the one exported object must end with `as const`
- **`schemas.ts`**: holds the field objects the contract's entries pick from, and nothing keyed by operation. See [Naming](naming.md). No schema is defined inline in `operations.ts`.
- **`contract.ts`**: imported only by the files of its own service, as `./contract`, and by its capabilities file. ESLint refuses it anywhere else, by any alias that reaches it (`@/services`, `@/careers`, `@/cms`), except a sub-contract, which an owner that implements it imports in its `contract.ts`, and the UI of its sub-service under `src/app/_components/`, which declares its forms with `Submitter.fromContract`. Elsewhere it is imported as a type alone. A new sub-contract that owners of another service implement is added to `subContracts` in `eslint.config.ts`; an internal sub-contract is not, since only its own service imports it, and where it shares its `contract.ts` with a sub-contract on that list, as the cms paragraphs', ESLint refuses the import of a name ending in `InternalContract` from that file anywhere else, so no owner implements an internal entry.
- **`actions.ts`**, under `src/app/_capabilities/`: must have `'use server'` at the top; only calls `makeAction()`
- **`serverCapabilities.ts`**, under `src/app/_capabilities/`: must import `'@ow-server-only'` at the top; only calls `ServerCapabilities.from()`, once, but in `images/specialPanels/`, which assembles the image panels of their owners' server capabilities
- Sub-domains, such as `mail/alias/`, follow the same layout within their subfolder, also under `_capabilities`
