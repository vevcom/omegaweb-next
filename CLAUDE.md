# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Omegaweb Next is the website for Sanctus Omega Broderskab, built with Next.js, TypeScript, Prisma and
PostgreSQL, and run in Docker. The documentation is in `docs/`, and this file is the way into it: the rules
that hold for every change, and which page to read before a task.

**Docs change in the same commit as what they describe**, and this file changes with them. They explain what the
code and its config are for and point to where they are. They do not repeat them, and never name what another
repository sets, such as production's domains. See [Writing docs](docs/developers/writing-docs.md).

## Checking your work

```bash
npm run lint                # ESLint. npm run lint:fix fixes what it can
npm run lint:style          # The CSS and SCSS
npx tsc --noEmit            # The types, also those of the tests
npm run docker:test         # The tests, with a database of their own
npm test                    # The tests, on a database you have started
npx prisma generate         # The Prisma client, after a schema change
npm run docker:migrate:dev -- --name <name>   # The migration a schema change needs
```

Every command is in [Commands](docs/developers/getting-started/commands.md).

## Rules

Each is a short form of what its page says. Read the page before you work on what it is about.

### Services

- Business logic is a ServiceOperation in `src/services/`, declared once as an entry of the service's `contract.ts` and made from it with `defineOperation`. [Services](docs/developers/architecture/services/index.md)
- An operation's body never gets or reads the session. What it needs to know of the caller is a param, which the authorizer checks. [Services](docs/developers/architecture/services/index.md#key-concepts)
- An authorizer is a `Require` chain in `contract.ts`, or in `auth.ts` when shared. `operations.ts` only gives it data, through `authorizerData`. [Authorizers](docs/developers/architecture/authorizers.md)
- `.callerIdOrNone()` is ANDed with an authorizer that grants, and never stands alone in a branch. [Authorizers](docs/developers/architecture/authorizers.md)
- `chain.allOf(extra)` only extends the last group of `chain`. `Require.allOf(chain, extra)` requires `extra` on every branch. [Authorizers](docs/developers/architecture/authorizers.md)
- `contract.ts` is imported by its own service and its capabilities file alone, except a sub-contract. [The contract](docs/developers/architecture/services/contracts.md#who-imports-what)
- The files of a service are named `constants.ts`, `contract.ts`, `operations.ts`, exported `as const`, and `schemas.ts`, each present where it is needed. No schema is defined inline in `operations.ts`. [The files of a service](docs/developers/architecture/services/folder-structure.md)
- A service's helpers that need no database and nothing of the server are in its `lib.ts`, exported as one object, such as `visibilityLib`, which pages may import. `src/lib/` holds only what knows of no single service, and the clients of things outside the site. [Where a helper goes](docs/developers/architecture/services/folder-structure.md#where-a-helper-goes)
- `actions.ts` is in `src/app/_capabilities/`, has `'use server'` at its top and only calls `makeAction()`. [The files of a service](docs/developers/architecture/services/folder-structure.md#rules)
- Data and params have separate field objects, and neither picks from the other's. [Naming](docs/developers/architecture/services/naming.md)
- `internalCall` runs no authorizer, so only server code that has already authorized the user calls it. [Internal calls](docs/developers/architecture/services/sub-operations.md#internal-calls)
- What a service has for server code alone, its own or another service's, is a sub-operation under `internal`, not a plain function that writes to the database. [Internal calls](docs/developers/architecture/services/sub-operations.md#internal-calls)
- Every operation says `read: true` or `read: false`. A read writes nothing but a repair, and what is no read calls another operation with the `caller` it is handed, or with `internalCall`. [A nested call says who it is made for](docs/developers/architecture/services/index.md#a-nested-call-says-who-it-is-made-for)
- A service does not write another service's rows. It calls that service's operations, in its own transaction. [A change that spans several services](docs/developers/architecture/services/sub-operations.md#a-change-that-spans-several-services)
- An entry whose act must be done once, however often it is sent, says `retryGuard: true`, and `result` beside it. [An act sent twice](docs/developers/conventions/concurrency.md#an-act-sent-twice)
- `checkVisibility`, `passesVisibilityWhere` and `visibilityFilter` in `src/auth/visibility/` say the same, so the three change together. [Visibility](docs/developers/architecture/visibility.md)
- A thing that differs between kinds of events is a field in `src/services/events/kinds.ts`, not a check on the kind where it is used. Only the dots suggested at each kind are elsewhere, in `eventDotRules`. [Events](docs/developers/architecture/events/index.md#what-follows-from-a-kind)
- A service never destroys a file. It deletes or changes the row that refers to it. [The store](docs/developers/architecture/store.md)

### Frontend

- A client component never imports from `operations.ts`. It calls actions, through capabilities. [Calling services](docs/developers/frontend/calling-services.md)
- A server component calls operations through the service's server capabilities, and never imports from `operations.ts`. A read action exists only when a client component needs it. [Calling services](docs/developers/frontend/calling-services.md)
- Every page but the logout page is built with `serverPage`, a layout that loads data, except the root layout, with `serverLayout`, and a section that loads on its own with `Suspendful`. No other server component reads. [Calling services](docs/developers/frontend/calling-services.md), [Sections of a page](docs/developers/frontend/sections.md)
- A page is declared in the `routes.ts` of its part and takes its route from there, and a link to it is a `SiteLink` given a link from the same routes, never `next/link`. A client component is given the link's `.href`. [Routes and links](docs/developers/frontend/routes.md)
- Access to a page is decided in its `operation`. Its `capabilities` do not guard it. [Calling services](docs/developers/frontend/calling-services.md#pages-serverpage)
- A capability is handed on whole. Only what opens it reads its `authorizer`, `action` or schemas. [The contract](docs/developers/architecture/services/contracts.md#who-imports-what)
- A server component takes one `allowed` and reads `allowed.edit.authorized`. It never destructures it, runs an authorizer or takes a boolean per ability. [Capabilities](docs/developers/architecture/capabilities.md)
- A client component uses `useAllowed`, and never reads the session to run an authorizer itself. [Authorization in client components](docs/developers/frontend/authorization.md)
- Never ask a submitter's authorizer beside it: the submitter, its `fallback`, `Form.Allowed` and `Form.Editable` decide. [One place decides](docs/developers/frontend/authorization.md#one-place-decides)
- A form is declared with `Submitter.fromCapability` as a top-level `const` ending in `Submitter`, in a `'use client'` file, and mounted with `Form.Form`. [Forms](docs/developers/frontend/forms/index.md)
- A form takes no `onSubmit`, `onChange` or `successCallback`. What happens after a save is a prop, or a `Step`. [Saving](docs/developers/frontend/forms/saving.md#step)
- A form's schema takes a number as `z.number()`, a date as `Zpn.date()` or `z.date()`, and a boolean as `z.boolean()`. `z.coerce` is only for what comes from outside the app. [Kinds](docs/developers/frontend/forms/kinds.md#the-table-of-kinds-and-the-empty-value)
- A failed action is shown with `actionErrorText`, `actionErrorMessages` or `<ActionErrorMessage>`, never from its code or messages. [Actions in client components](docs/developers/frontend/calling-services.md#actions-in-client-components)

### Database

- A schema change needs a committed migration, at most one per feature or fix in a pull request. [Migrations](docs/developers/database/migrations.md)
- A migration that has reached prod is never edited, deleted or squashed, unless it failed there. [Migrations](docs/developers/database/migrations.md#one-migration-per-feature)
- A migration is backward-compatible with the release before it. [What a deploy runs](docs/developers/database/migrations.md#what-a-deploy-runs)

### All code

- Comments are brief, linear and say only what the code does not. No asides in parentheses or dashes. [Comments](docs/developers/conventions/comments.md)
- Callbacks use full variable names and no single letters, as `group => group.id`. [Lint](docs/developers/conventions/lint.md#variable-names)
- A file that must run only on the server imports `'@ow-server-only'` at its top. [Server-only code](docs/developers/conventions/server-only-code.md)
- A callback whose result is only awaited is typed `Awaitable<T>`. [Awaitable callbacks](docs/developers/conventions/awaitable-callbacks.md)
- Never `new Date(year, month, ...)`, a local getter such as `getDate` in `src/services` or `src/lib`, or `toLocaleString` without a `timeZone`. [Dates and timezones](docs/developers/conventions/dates-and-timezones.md)
- Take the simplest mechanism that holds: a constraint, one atomic statement, a row lock, an advisory lock, then `SERIALIZABLE`. Keep transactions short. [Concurrency](docs/developers/conventions/concurrency.md)

## Before you touch

| Before you touch | Read |
|---|---|
| Any code | [Comments](docs/developers/conventions/comments.md), [Lint](docs/developers/conventions/lint.md), [Server-only code](docs/developers/conventions/server-only-code.md), [Awaitable callbacks](docs/developers/conventions/awaitable-callbacks.md), [Dates and timezones](docs/developers/conventions/dates-and-timezones.md) |
| The setup, the dev containers or a command | [Getting started](docs/developers/getting-started/index.md), [Development](docs/developers/getting-started/development.md), [Commands](docs/developers/getting-started/commands.md) |
| A new feature, from its schema to its page | [A new feature from schema to page](docs/developers/getting-started/new-feature.md) |
| Where a file goes, or an import path | [Project structure](docs/developers/architecture/project-structure.md), [Path aliases](docs/developers/architecture/path-aliases.md) |
| A service, its contract, schemas or names | [Services](docs/developers/architecture/services/index.md), [The contract](docs/developers/architecture/services/contracts.md), [The files of a service](docs/developers/architecture/services/folder-structure.md), [Naming](docs/developers/architecture/services/naming.md), [Authorizers](docs/developers/architecture/authorizers.md) |
| A service other services build on, or `implement…` | [Sub-operations](docs/developers/architecture/services/sub-operations.md), [Implement factories](docs/developers/architecture/services/implement-factories.md), [Special things](docs/developers/architecture/services/special-things.md) |
| What is remembered in a render or across requests | [The caches](docs/developers/architecture/services/caches.md) |
| Who may do or see something | [Authorizers](docs/developers/architecture/authorizers.md), [Capabilities](docs/developers/architecture/capabilities.md), [Visibility](docs/developers/architecture/visibility.md) |
| Groups, memberships or the revue's groups | [Groups](docs/developers/architecture/groups.md) |
| Events, their slots, registrations, deregistrations or dots | [Events](docs/developers/architecture/events/index.md), [Slots](docs/developers/architecture/events/slots.md), [Linked events](docs/developers/architecture/events/linked-events.md), [Deregistration](docs/developers/architecture/events/deregistration.md), [Dots](docs/developers/architecture/events/dots.md) |
| Signing in, sessions, passwords or company users | [Authentication](docs/developers/architecture/authentication.md), [Account flows](docs/developers/architecture/account-flows.md), [Company users](docs/developers/architecture/company-users.md), [Signing in in production](docs/developers/production/signing-in.md) |
| Aliases, addresses, mailboxes or sending mail | [Mail addresses](docs/developers/architecture/mail-addresses.md), [Mail server sync](docs/developers/architecture/mail-server-sync.md), [Mail in development](docs/developers/getting-started/mail.md), [Mail in production](docs/developers/production/mail.md) |
| Notifications, who has access to a channel, or a user's feed | [Notifications](docs/developers/architecture/notifications.md) |
| The chat | [Chat](docs/developers/architecture/chat.md), [Chat in development](docs/developers/getting-started/chat.md) |
| Uploaded files | [The store](docs/developers/architecture/store.md) |
| Images, their collections or their upload | [Images](docs/developers/architecture/images.md) |
| A route under `src/app/api/`, or API keys | [The API](docs/developers/architecture/api.md) |
| Payments by card, or Stripe | [Stripe in development](docs/developers/getting-started/stripe.md) |
| Articles, paragraphs, cms images or links | [CMS](docs/developers/architecture/cms.md) |
| Social icons, or links to other platforms | [Social icons](docs/developers/architecture/social-icons.md) |
| Work outside requests | [Background workers](docs/developers/architecture/workers.md) |
| A page, a layout or a call to an action | [Calling services](docs/developers/frontend/calling-services.md), [Sections of a page](docs/developers/frontend/sections.md), [Authorization in client components](docs/developers/frontend/authorization.md) |
| A page's address, a link, or a `routes.ts` | [Routes and links](docs/developers/frontend/routes.md) |
| A list that is read a page at a time | [Paging](docs/developers/frontend/paging.md) |
| A form | [Forms](docs/developers/frontend/forms/index.md), [Fields](docs/developers/frontend/forms/fields.md), [Kinds](docs/developers/frontend/forms/kinds.md), [Buttons](docs/developers/frontend/forms/buttons.md), [Saving](docs/developers/frontend/forms/saving.md) |
| A form in edit mode, a gate, or a sub-service's form | [Edit mode and gates](docs/developers/frontend/forms/edit-mode-and-gates.md), [The forms of a sub-service](docs/developers/frontend/forms/sub-services.md) |
| The schema, a migration or the seed | [Database](docs/developers/database/index.md), [Migrations](docs/developers/database/migrations.md), [The Prisma schema](docs/developers/database/schema.md), [Seeding](docs/developers/database/seeding.md) |
| A transaction, a lock, or an act that may be sent twice | [Concurrency](docs/developers/conventions/concurrency.md) |
| How something looks, a theme or a class | [Styling](docs/developers/frontend/styling.md) |
| A pop-up | [Pop-ups](docs/developers/frontend/pop-ups.md) |
| Errors | [Error handling](docs/developers/conventions/error-handling.md) |
| Tests | [Testing](docs/developers/testing/index.md) |
| The images, a deploy or production's environment | [Production](docs/developers/production/index.md), [Trying the production images](docs/developers/production/trying-the-images.md), `deploy/README.md` |
| A branch, a commit or a pull request | [Git and pull requests](docs/developers/conventions/git-and-pull-requests.md) |
| A workflow, or a check that fails on GitHub | [Workflows](docs/developers/conventions/workflows.md) |
| The docs | [Writing docs](docs/developers/writing-docs.md) |
| How `/docs` shows the docs | [The docs service](docs/developers/architecture/docs.md) |

The whole tree starts at [docs/developers](docs/developers/index.md), and each folder's `index.md` lists its
pages: [Architecture](docs/developers/architecture/index.md), [Frontend](docs/developers/frontend/index.md),
[Conventions](docs/developers/conventions/index.md). On the site the docs are also there as markdown, listed at `/docs/llms.txt`.
