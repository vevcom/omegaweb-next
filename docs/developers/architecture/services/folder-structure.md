# The files of a service

Each service domain follows a standard file layout. See `src/services/omegaquotes/` as the canonical example:

```
src/services/[domain]/
├── constants.ts    # Domain constants and config values: env vars, field selections
├── contract.ts     # defineContract(): the schemas and the authorizer of each operation, and defineSubContract() for what its owners implement and for its internal ones
├── operations.ts   # defineOperation() and defineSubOperation() calls, exported as `{ ... } as const`
├── schemas.ts      # Plain Zod schemas: the field objects the contract picks from
└── types.ts        # TypeScript types specific to this domain, if needed

src/app/_capabilities/[domain]/
├── actions.ts            # 'use server': makeAction() wrappers, one per operation
├── capabilities.ts       # defineCapabilities(): the contract joined with its actions, for the frontend
├── clientCapabilities.ts # 'use client': ClientCapabilities.from(fooCapabilities), what is stepped down in, where one is needed
└── serverCapabilities.ts # server only: ServerCapabilities.from(fooCapabilities, fooOperations), what a server component calls, where one does
```

## When a service has capabilities

A service has a `capabilities.ts` when a page or a client component reaches it through a capability, a `serverCapabilities.ts` when a server component calls one of its operations, and a `clientCapabilities.ts` when a page or a component hands its capabilities to a sub-service's component, or `useAction`, `useAllowed` or a paging takes one of them, and otherwise none, see [Forms](../../frontend/forms/index.md).

One whose operations only server code calls has none: the event quotas hold only their `visibility` in `contract.ts`, beside their internal sub-contract, the owners of a special notification channel hold its key alone in a `contract.ts` of their own, `careers` and `chat`, or beside the rest of theirs, news, events, omegaquotes, ombul and `careers/jobAds`, and no capabilities file gives it an action, since no client component reads it, while the pages that show the channels of `careers` and `chat` read them through their server capabilities, and `auth/feideAccounts`, an internal helper of NextAuth, has an internal sub-contract alone: its `create`, `readUser` and `updateEmail` are its entries, which only NextAuth's adapter and callbacks call, with `internalCall`. The events' `connectToLedgerAccount`, which `saveSetup` calls to link the account an event is paid into, is an entry no action offers.

## Rules

- **`constants.ts`**: not `ConfigVars.ts` or any other name
- **`operations.ts`**: the exported object must end with `as const`
- **`schemas.ts`**: holds the field objects the contract's entries pick from, and nothing keyed by operation. See [Naming](naming.md). No schema is defined inline in `operations.ts`.
- **`contract.ts`**: imported only by the files of its own service, as `./contract`, and by its capabilities file. ESLint refuses it anywhere else, by any alias that reaches it (`@/services`, `@/careers`, `@/cms`), except a sub-contract, which an owner that implements it imports in its `contract.ts`, and the UI of its sub-service under `src/app/_components/`, which declares its forms with `Submitter.fromContract`. Elsewhere it is imported as a type alone. A new sub-contract that owners of another service implement is added to `subContracts` in `eslint.config.ts`; an internal sub-contract is not, since only its own service imports it, and where it shares its `contract.ts` with a sub-contract on that list, as the cms paragraphs', ESLint refuses the import of a name ending in `InternalContract` from that file anywhere else, so no owner implements an internal entry.
- **`actions.ts`**, under `src/app/_capabilities/`: must have `'use server'` at the top; only calls `makeAction()`
- **`serverCapabilities.ts`**, under `src/app/_capabilities/`: must import `'@ow-server-only'` at the top; only calls `ServerCapabilities.from()`, once, but in `images/specialPanels/`, which assembles the image panels of their owners' server capabilities
- Sub-domains, such as `mail/alias/`, follow the same layout within their subfolder, also under `_capabilities`
