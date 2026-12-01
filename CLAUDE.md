# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Omegaweb Next is the website for Sanctus Omega Broderskab, built with Next.js 16, TypeScript, Prisma, and PostgreSQL. The application runs in Docker containers for both development and production.

## Development Commands

### Running the Application

```bash
npm run docker:dev
```
or
```bash
docker compose --env-file .env --env-file deploy/base/postgres.env -f docker-compose.dev.yml up --build
```

### Testing

Run all tests:
```bash
npm test
```

Tests use Jest with a custom Prisma test environment. The environment variable `IGNORE_SERVER_ONLY=true` is required for tests.

### Linting

```bash
npm run lint
```

Auto-fix linting errors:
```bash
npm run lint -- --fix
```

### Database Operations

Reseed the database. This deletes all data and re-seeds it:
```bash
npm run docker:reseed
```

Create a migration after schema changes. It writes `src/prisma/migrations/<timestamp>_<name>/`, which must be committed. The dev database is built from migrations, so a schema change only reaches it through one. This works whether or not the dev environment is running:
```bash
npm run docker:migrate:dev -- --name <name>
```

A PR must contain at most one migration per feature or fix it introduces, as long as that work has never reached prod. The one exception is what Postgres refuses to do in a single transaction, such as using an enum value in the migration that adds it; the second migration then says so in a comment at its top. Iterating on a schema locally before a PR is normal and produces several migrations; squash them into one before opening or updating the PR, by deleting the extra migration folders, resetting the dev database, and regenerating a single migration from the final schema. Once a migration has shipped to prod, it is final and must never be edited, deleted, or squashed; a later change goes in a new migration.

Regenerate Prisma client after schema changes:
```bash
npx prisma generate
```

Access Prisma Studio for database exploration:
```bash
npm run docker:prisma-studio
```

Access the container shell:
```bash
docker exec -it -w /workspaces/omegaweb-next pn-dev /bin/bash
```

## Architecture

### Service Layer Pattern

The codebase uses a ServiceOperation pattern for all business logic. Services live in `src/services/` and are organized by domain, such as `users`, `groups`, `cms`, and `events`.

**Key concepts:**
- **ServiceOperation**: core abstraction defined in `src/services/serviceOperation.ts`. All business logic is wrapped in ServiceOperations.
- **Server Actions**: client-callable functions created by wrapping ServiceOperations with `makeAction()` from `src/services/serverAction.ts`.
- **Authorization**: every ServiceOperation has an authorizer built with the `Require` chain from `src/auth/authorizer/Require.ts`. See [Authorizers](#authorizers).
- **The session is the authorizer's.** An operation's body is not handed the session, so it sees nothing of who asks but the filter its authorizer may hand it, which `.visibilityFilter()` makes from the session. Under `src/services/` only `serverAction.ts` may import `ServerSession` or NextAuth's `getServerSession`, and nothing may import `@/app/ServerPage`, which reads the session for a page, and only the log of the Prisma client may import `getContext`: eslint refuses the rest. A body that needs to know of the caller, such as the id of the user who registers or pays, takes it as a param, and the authorizer checks it against the session: `.userId()` or `.callerId()` where a user is required, `.callerIdOrNone()` where the caller may also be a visitor.
- **Transaction Management**: the `transaction` flag says how a ServiceOperation relates to database transactions. `'OPENS'` means it opens its own: transactions cannot be nested, so the type system and runtime validation prevent calling such an operation from within an existing transaction. `'RUNS_IN'` runs it in the caller's transaction when there is one, and in one of its own otherwise, for an operation of several writes that belong together. `'NONE'`, the default, runs on whatever client it is given.

**Pattern example:**
```typescript
// auth.ts
export const fooAuth = {
  update: Require.permission('FOO_ADMIN').or().userId(),
} as const

// schemas.ts
const dataFieldSchemas = z.object({ name: z.string().trim().min(2).max(40) })
const paramsFieldSchemas = z.object({ id: z.number() })

export const fooSchemas = {
  data: {
    update: dataFieldSchemas.pick({ name: true }),
  },
  params: {
    update: paramsFieldSchemas.pick({ id: true }),
  },
}

// operations.ts
const update = defineOperation({
  paramsSchema: fooSchemas.params.update,
  dataSchema: fooSchemas.data.update,
  authorizer: async ({ params, prisma }) => {
    const foo = await prisma.foo.findUniqueOrThrow({ where: { id: params.id }, select: { ownerId: true } })
    return fooAuth.update.data({ userId: foo.ownerId })
  },
  operation: async ({ params, data, prisma }) => {
    // Business logic here
  }
})

// actions.ts
export const updateFooAction = makeAction(fooOperations.update)
```

A service is written in one of two forms while the services are moved from the one above to the contract form. In the contract form an operation is declared once, as an entry of `contract.ts`, and its operation, its action and what the frontend imports are made from that entry. Its actions and capabilities are not in the service: they are how the frontend reaches it, as an API route is, and live under `src/app/_capabilities/`, in a tree that mirrors `src/services/`. See `src/services/omegaquotes/` and `src/app/_capabilities/omegaquotes/`.

**Contract form:**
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

- **`defineContract(name, entries)`**, from `src/services/serviceContract.ts`, takes the contract's name and an entry per operation: its `params` schema and its `data` schema, each left out when the operation takes none, and `authorizer`, its rule. `contract.ts` imports nothing of the server, so the browser can import it too.
- **The name** is the service's, such as `'omegaquotes'` or `'applicationPeriods'`, and marks each entry in the types, so it follows to the operation, the action and the capability made from the entry. It is what tells two contracts of the very same entries apart, since a rule's type does not hold its permission, so it is a literal, and the compiler refuses a plain `string`, and unique among the contracts, which `tests/services/contractNames.test.ts` holds it to. The mark holds it invariant, so a contract named by a union or a pattern takes the actions of no contract its name covers. At run time each entry holds `name`, the contract's name and its key, as `omegaquotes.create`, and an entry on a key that holds a whole contract the path through that key, as `news.visibility.updateRegularLevel`, by which a message names it. Nothing looks a contract up by its name.
- **A soft check** is a second schema on the entry of the operation it stands in the way of, `softCheck`, made with `defineSoftCheck<Input>({ key: true, ... }, check)` from `src/services/softCheck.ts`, which names every key of its input, and an entry and a form take no other schema as one. Its findings never refuse a value: each has a level, `missing`, which stands in the way of that operation, or `warning`, allowed but rarely meant, carried in the zod issue's `params`, and a path, the field where it is put right. It takes whatever is held at each key, so it runs on whatever a form holds, and its input is the values of the form it is shown in, which the operation reads from what is stored. An issue it did not flag counts as `missing`, so a check that cannot run never lets its operation through. The operation runs it itself, and refuses with the `missing` messages (`missingOf`), as `eventOperations.setPublished` does with `eventSetupChecks` (`events/setupChecks.ts`) on the stored event, read as the form holds it by `eventSetupCheckedOf` in `events/setupDraft.ts`. The capability carries it, so a page reads it as `eventCapabilities.setPublished.softCheck`.
- **`defineOperation(entry, { authorizerData?, operation })`** makes the operation of an entry. Its schemas and its rule are the entry's, so it cannot run another rule than its own. `authorizerData` returns the data the rule still needs, and may read the database. Leaving it out is a type error when the rule needs data, and so is giving it when the rule needs none. It may return more than the rule needs, but never a `session`. `transaction` is the flag of the other form, and gives `operation` the client it says.
- **`defineCapabilities(contract, actions)`** joins the contract with its actions, by key. An action made from another entry, from another contract or from no entry is a type error, also when the two contracts' entries are the very same. The result has every key of the contract, each with `params`, `data`, `authorizer` and `action`, which is `undefined` for an operation given no action.
- A service's `contract.ts` is imported by the service's own files and by its capabilities file under `_capabilities`, and by nothing else, except a sub-contract, which the contracts that implement it import too. See [Sub-operations, ownership checks and internal calls](#sub-operations-ownership-checks-and-internal-calls). The frontend imports from `@/capabilities/...` and hands a capability whole to what opens it: `Form.Submitter`, `useCapability`, `useAction`, `serverPage` and `serverLayout`, and `useAuthorizer`, `useEditMode` and `runCapabilities` for its rule alone, as `{ capability, authorizerData }`. A nav item takes them the same way, see [Capabilities](#capabilities). Nothing else reads a capability's `authorizer`, `action` or schemas, which ESLint refuses in `src` on a name ending in `Capabilities`, as `fooCapabilities.update.authorizer`, and nothing hands its rule out as a bare authorizer. What decides one reads its rule through `ruleOfRequest` in `capabilities.ts`, which checks no types, so ESLint refuses importing it outside `useAction`, `useAuthorizer`, `useCapability` and `navDef.ts`. A paging context reads its pages through the capability of the read, see [Paging](#paging).

### Authorizers

Rules are written once as `Require` chains, in a service's `auth.ts` or in the entries of its `contract.ts`. The same rule runs on the server, inside the operation, and on the frontend, with `useAuthorizer`. `operations.ts` only supplies data to a rule, with `.data({...})` or through `authorizerData`. It never builds a `Require` chain itself.

- **Conditions:** `.permission('X')`, `.user()`, and `.userField()` take no extra data. `.userId()` needs `{ userId }`. `.callerId()` needs `{ callerId }`, the id of the user an operation is told it is called by, which must be the logged-in user's. `.callerIdOrNone()` is the same where the operation is open to a session with no user, which then gives none, so it is ANDed with a rule that grants and never stands alone in a branch; `.callerCompanyUserIdOrNone()` is that for a company user. `.groupAdmin()` needs `{ groupId }`. `.companyUser()` takes none, `.companyUserId()` needs `{ companyUserId }`, and `.companyMember()` and `.companyAdmin()` need `{ companyId }`; see [Company users](#company-users). `.levelOfDoubleVisibility({ level })` needs `{ visibility }`. `.ownership<Data>(check)` and `.custom<Data>(check)` let the caller define the check. `.visibilityFilter()` attaches a Prisma `where` filter to a list query instead of denying it. `.nothing()` means the operation has no access rule.
- **Combining:** conditions in a chain are ANDed; `.or()` starts a new OR'd group. `.anyOf(...)` and `.allOf(...)` combine already-built chains. `chain.allOf(extra)` only extends the last group of `chain`; use `Require.allOf(chain, extra)` to require `extra` on every branch.
- **Data:** a chain that needs data, such as `userId` or `groupId`, is a type error until `.data({...})` has supplied all of it. Rules that need data from the database fetch it in the operation's `authorizer`. The authorizer may be async and receives `prisma`; it then calls `.data()`. An operation made from a contract entry returns the data from `authorizerData` instead. A `session` among the data is never used: a rule checks the session it is run for.

### Sub-operations, ownership checks and internal calls

- **`defineSubOperation`** defines an operation for a sub-service, such as CMS paragraphs, images, or links, that other services embed. It has no authorizer of its own. Its schemas and `operation` are functions, so an implementer can pass implementation fields.
- **`.implement({ authorizer, ownershipCheck, beforeRun? })`** turns a sub-operation into a callable operation for one owning service. For example, `companyOperations` implements `cmsImageOperations.update` for a company's logo.
  - `authorizer`: may this user act on the owning resource?
  - `ownershipCheck`: does the sub-resource actually belong to the owning resource? For example, is the paragraph the career page's special paragraph? Returning false rejects the call. This is resource-to-resource integrity, not user permission.
  - `beforeRun`: optional extra checks that run after both and may throw.
- **A sub-contract** is the contract form of a sub-service: `defineSubContract(name, entries)` in its `contract.ts` holds an entry per sub-operation, with its `params` and `data` schemas and no rule. The name is in the types alone and tells two sub-contracts of the very same entries apart, so it is unique among the sub-contracts, such as the sub-service's own name: the compiler refuses a name that is not a string literal, and a test refuses one given twice. Only the CMS paragraphs, images and links (`cms/paragraphs/contract.ts`, `cms/images/contract.ts` and `cms/links/contract.ts`, each an update and the read of a special one), the visibility and the double level visibility (`visibility/contract.ts`), the account flows (`accountFlows/contract.ts`), the mail address (`mail/address/contract.ts`), the mail traversal (`mail/traversal/contract.ts`), the chat spaces (`chat/spaces/subservice/contract.ts`), the notification channel (`notifications/channels/subservice/contract.ts`), the group types' reads and migrations (`groups/contract.ts`), the special image collection (`images/subservice/special/contract.ts`), the search, a site's and a category's (`search/contract.ts`), the article and the article section (`cms/articles/contract.ts` and `cms/articleSections/contract.ts`), and the creation of a payment (`ledger/payments/creation/contract.ts`, which the payments' own contract implements twice, as `create` for a payment collected through Stripe and `createManual` for a manual one, each with its rule, the body written once in `operations.ts` beside the sub-contract and given its provider by the implementation) have one yet, and every other sub-operation is written in the form above. A key of a sub-contract may hold an entry of another sub-contract, which keeps that sub-contract's mark, so what an owner implements there is taken where that sub-contract's own entry is: an article's `coverImage` is `cmsImageContract.update`, and a section's `cmsParagraph`, `cmsImage` and `cmsLink` are the cms sub-contracts' entries, which the cms parts' operations and sub-submitters take as they are. An entry whose result the UI of its sub-service reads says what its operation returns, in the types alone, as `returns: returns<string>()`. The sub-operation is made from its entry with `defineSubOperation(entry, { operation })`, and an operation that returns another shape than its entry says is a type error. An operation that reads the filter of its owner's rule types its second argument, as `prismaWhereFilter: Prisma.EventWhereInput | undefined`, and an owner whose rule hands another filter, or none, is then a type error; one that reads none is handed none in its types, whatever the rule hands. It takes `transaction`, short of `'OPENS'`, since an owner's operation may be called inside a transaction. An owner implements the entry in its own contract with `subEntry.implement({ implementationParams?, authorizer })`, which adds its rule and, when it has them, its implementation params, and makes its operation from that entry with `subOperation.implement(ownerEntry, { authorizerData?, ownershipCheck, beforeRun? })`, where `beforeRun` runs after the rule and the ownership check, as in the form below. So the owner's operation runs its entry's rule, and `authorizerData` is required, refused and checked as for a plain operation, and is given the implementation params too. An entry implemented from another sub-entry, a plain entry and an implemented entry given to `defineOperation` are type errors. The sub-operation still takes `.implement({ authorizer, ownershipCheck })` beside it, for the owners not yet moved. See `careers/team/contract.ts`. An owner implements a whole sub-contract at once with `subContract.implement({ implementationParams?, authorizers })`, which gives a contract of the implemented entries, one rule for each and a type error until every entry has one, on a key of the owner's contract: `visibility: doubleLevelVisibilityContract.implement({ ... })` in `news/contract.ts`. `defineCapabilities` takes the actions of such a key nested the same way, as `{ visibility: { updateRegularLevel: ... } }`, and gives the capabilities nested so. The entries of such a key are marked with the owner's contract and both keys, so another owner's action there is refused as one of another contract is, also when the two groups are of the same type. A rule given to `subEntry.implement` is a const, as every rule in an `auth.ts` is, since one written there with a check of its own, such as `Require.filter(...)`, loses the type of its data.
- What a sub-resource requires whoever owns it is in every implementer's authorizer, through a helper of the sub-service the implementer wraps its own rule with: linking an image into a cms image takes administrating the image's collection, so every implementer of `cmsImageOperations.update` returns `cmsImageAuth.update(itsRule, linkedImageCollection)`. An owner whose update is an entry of its contract runs no rule but the entry's, so the entry's rule is that one as a const, `cmsImageAuth.updateRule(itsRule)` in its contract, whose data is `linkedImageCollection`, which its `authorizerData` reads with `cmsImageOperations.readCollectionOfLinkedImage`, and the data its own rule still needs, such as the article categories' `{ visibility }`. A page or a submitter that decides it before an image is picked gives `{ linkedImageCollection: null }`, which is whether the user may edit the cms image at all, and the server checks the image linked.
- **`.internalCall({ params, data, ... })`** runs a sub-operation from server code with no authorizer and no ownership check. Use it only for calls from other operations or server code that has already authorized the user.
- A service's own writes that only its server code calls are sub-operations too, grouped under `internal` in its operations object, next to the authorized operations at the top level. For example `eventQuotaOperations.internal.create` and `eventNotificationOperations.internal.createChannels`. A plain function that writes to the database is not used for this.
- A change that spans several services is one authorized operation that opens the transaction and calls each service's own operations in it, as `eventOperations.saveSetup` does for an event with its variants, quotas, administrators and ledger account. It does not write the other services' rows itself.
- A sub-operation parses the data it is given, also on an internal call. So one that takes what an authorized operation has already parsed has a data schema that changes nothing when run twice: no conversion such as kroner to øre, and no form value such as `'NULL'` or `''` standing for null. See `parsedFieldSchemas` in `events/variants/schemas.ts`.
- A service that owns a CMS image, paragraph or link creates it through that sub-service's `create.internalCall`, inside its own transaction when it creates the owning row, for example `companyOperations.create`, and never by nesting the CMS row in the owner's Prisma write.
- **`implement…` factories** turn a whole sub-service into what one owner needs, where implementing its sub-operations one by one would repeat the same authorizer and ownership check. They all return the same shape: the authorized operations at the top level, ready for `makeAction` or a page, and under `internal` the sub-operations the owner's own server code calls with `.internalCall`. An owner creates, reads and destroys its sub-resources through `internal`, for example `visibility.internal.create`, `article.internal.create` and `flairImageCollection.internal.uploadImage`, and not through the sub-service's operations directly. The factories are `implementVisibilityRead`, which takes an owner's entry implementing `visibilityContract.readMatrix` and the data its rule needs, as `implementVisibilityRead(eventContract.adminVisibility, { readVisibility, authorizerData })`, or a bare authorizer for an owner not yet moved, `implementVisibilityOperations`, which takes an owner's implementation of `visibilityContract`, as `implementVisibilityOperations(mailingListContract.visibility, { readVisibility, emptyMeans })`, and gives each rule the owner's matrix, and `implementDoubleLevelVisibilityOperations`, which also takes an owner's implementation of `doubleLevelVisibilityContract`, as `implementDoubleLevelVisibilityOperations(newsContract.visibility, { readDoubleLevel })`, and gives each rule the matrix of both levels, `implementNotificationChannelsForPurpose`, which gives its sub-operations under `internal` alone, made from the entries of `notificationChannelContract` for a purpose, and `ownsChannel`, so an owner implements each it lets users do with an entry of its own and `ownsChannel` as the ownership check, as `notifications/channels/manual/operations.ts` does, whose `beforeRun` on create and update holds a manual channel to the methods its parent offers and to those the manual channels right under it offer, as far as an update changes them, while the channels a service makes take theirs from config, `implementMailAddressOperations`, `implementChatSpaces`, which takes an owner's implementation of `chatSpaceContract` and gives each rule the data `ruleData` names for its entry, one for each entry since what an entry's `authorizerData` is given depends on its schemas, and `implementChatSpaceName` for an owner of `chatSpaceNameContract` too, `implementArticleOperations` for the articles a service owns, which takes an owner's implementations of `articleContract` and `articleSectionContract` on the keys `article` and `articleSections` of its contract, with `ruleData`, the data of the article's rule, which the images' rule is given with the linked image's collection, as `implementArticleOperations(articleCategoryContract, { maxNameLength, ownedArticles, ruleData })`, or an owner's authorizer for one not yet moved, `implementArticleSectionOperations` for the article sections it owns outside any article, and the special ones below. The owner hangs the result on a key named for the sub-resource, such as `visibility`, `article` or `articleSection`, and keeps its implementation params under the same key in its schemas. `implementAccountFlows`, which takes a kind's implementation of `accountFlowsContract` with the kind, and the group type factories in `groups/implementGroupType.ts` return authorized operations only, those of the reads and the migrations made from a type's implementation of `groupTypeContract`, `groupMigrationContract` or `groupStraightAwayMigrationContract` with `ruleData` as `implementChatSpaces` takes it, and those of the members still in the form above, and `implementStore` returns plain functions and a worker, since nothing of a store is called by a user. `implementSearchAll` makes a site's global search from its implementation of `searchContract.searchAll` and the category searches it spans, and `implementSearchOperation` a category's search from its owner's implementation of `categorySearchContract.search`, whose rule hands the filter its `find` is typed to read, as the events' and the news' visibility, or none, or from a bare authorizer for an owner not yet moved, which the companies are. In the manual member management of `implementSimpleAddRemoveMembersOperation`, removing a member deactivates the membership and keeps it as the group's history, and `destroyMembership` deletes one for good, for a membership that should never have been there.
- **Group types.** A group is a `Group` and one row of its `groupType`, whose service in `src/services/groups/` builds its operations from the group type factories. Every type implements `groupTypeContract` (`readExpanded`, `readMembers`, `readMembershipsOfUser`) on the key `groupType` of its contract, and its migration on the key `migration`: `groupMigrationContract` (`migrateGroup`, `pension`) for a type migrated one group at a time, and `groupStraightAwayMigrationContract` (`migrateGroups`) for one that follows Omega's order. `MigrateGroup` and `PensionGroup` in `_components/Group/` are the sub-submitters of the first, which an owner implements in a client file beside its page, as `committeeMigrationSubmitters.ts`. The member management (`addMembers` and the rest, `reorderMembers`) and `ManageGroupMembers` are still in the form above. A type's `readExpanded` rule stays in its `auth.ts`, since `readExpandedOfAllTypesAuth` runs every type's. The compiler does not find every place that lists the types: a new type is also added to `checkGroupValidity` and `inferGroupName` in `src/lib/groups`, the generics of `groups/types.ts`, `groupsWithRelationsIncluder` and `readGroupsOfUserIncluder`, `readPensionableGroup`, the lockers' reservation includer and the mail traversal's `groupTypeRelations`. A revue sub group (`groups/revueSubGroups/`) has no name of its own: it is named by its revue group, which the revue service (`revue/groups/`) makes and destroys it with through `internal`. A revue group is a committee or a revue sub group, and `RevueGroupInRevue` says which revues it is in and which order of its group's memberships is each revue's. Those memberships are the revue's members: only the active ones while the group stands in that order, and every one once it has moved past it or been pensioned. Removing a member deactivates the membership, so one removed during the year is listed again once the group is migrated, and an admin takes a membership out of a revue for good with the group's `destroyMembership`. A revue may be made with groups, each at an order chosen for it, which it puts in through `addToRevue` in its own transaction and changes nothing else about. Migrating and pensioning a sub group is done on its own admin page.
- **Special things** are rows addressed by a fixed enum value and owned by one service: a special article, special paragraphs, cms images and links, a special image collection, a special notification channel. The owner gets them from `implementSpecialArticle`, `implementSpecialCmsParagraphs`, `implementSpecialCmsImages`, `implementSpecialCmsLinks`, `implementSpecialCollection` and `implementSpecialNotificationChannel`, which also takes the owner's entry implementing `notificationChannelContract.readSpecial`, the rule of who may read the channel. The `special` passed in is the ownership check, so the owner never writes one. Those of the CMS paragraphs, images and links take the owner's implementation of their sub-contract, on a key of its contract, and its specials: `implementSpecialCmsImages(frontpageContract.cmsImages, { specials })`, where the contract holds `cmsImages: cmsImageContract.implement({ authorizers: { read, update } })`. `implementSpecialCollection` takes the owner's implementation of `specialCollectionContract`, the reads of its image panel, with its special, the extensions it takes and its config: `implementSpecialCollection(promoContract.imageCollection, { special, allowedExtensions, config })`, and gives them beside `internal.read`, `uploadImage` and `destroyImage`. Their rule is who may look through the collection, and so administrates it when an image of it is linked into a cms image, which `cms/images/auth.ts` reads through `specialImagePanelAuth` in `images/specialPanels/auth.ts`, so the owner keeps that rule in its `auth.ts`, as `promoAuth.imageCollection`. On the frontend `useSpecialImagePanels` in `Image/ImagePanel/` decides each panel for the session and gives its reads, through the owner's capabilities. An owner not yet moved gives its panel rule as `imagePanelAuth` instead, and its reads are actions of `images/specialPanels/actions.ts`. `implementSpecialArticle` takes the owner's contract, which holds its `read` and its implementations of `articleContract` and `articleSectionContract` on the keys `article` and `articleSections`, and its special: `implementSpecialArticle(cabinArticleContract, { special: 'CABIN_PAGE' })`. An owner not yet moved, the revue's frontpage, gives its rules as before. The name of a special one is the read's params, and its owner has no implementation params, so a rule of a special paragraph, image or link takes no data, except the image update's, which takes the linked image's collection, see above. Each returns `internal.read`, which reads the row without an authorizer and creates it when it is missing, beside the authorized `read` and updates. Where the row has a config, `internal.generateFromConfig` brings it in line with it, for the seeder.
- **A visibility** is a list of requirements, all of which must pass, and a requirement a list of conditions, one of which must. A condition is a group with what of its memberships count: `order`, the memberships of that order or of any order when null, `onlyActive`, only the active ones, and `onlyAdmins`, only the group's admins. `checkVisibility` says whether memberships pass one, and `passesVisibilityWhere` and `visibilityFilter` in `src/auth/visibility/` say the same as filters on users and on visibilities, so the three must change together.
- **A visibility on the frontend** has a factory of its own, in `src/app/_components/Visibility/VisibilityComponents.tsx`. An owner calls `implementVisibilityComponents` or `implementDoubleLevelVisibilityComponents` once, in a file beside its pages such as `news/newsVisibility.ts`, with its wording (`verb`, and `everyone` for what no requirements means), its update actions and `defaultMembershipRequirements`, what a group picked in the editor starts as by its group type: `{ order, onlyActive }`, where `order` is a number, null for any order or `'CURRENT_GROUP_ORDER'`, the picked group's own current order, which need not be Omega's. A picked group never starts as only the admins. It has no default, so every owner states it, for each level of a double level, with one of the two records in `defaultMembershipRequirements.ts` beside the factory. A visibility of who sees or signs up takes `regularDefaultMembershipRequirements`, which starts a group at `{ order: 'CURRENT_GROUP_ORDER', onlyActive: false }`, except an Omega membership group and a study programme, whose members stay active in the order they joined in, at `{ order: null, onlyActive: true }`. One of who administers or changes something, and the recipients of a notification sent by hand, since it is sent at once, take `adminDefaultMembershipRequirements`, which starts every group at `{ order: null, onlyActive: true }`. It gets `Field`, the editor as a field of a form, `Form`, which saves the visibility on its own, and `Description`, `describe` and `heading`, and for a double level `Forms` and `Description` for both. An owner of a visibility in the contract form gives `implementVisibilityComponents` the capabilities of its whole implementation, `capabilities: mailingListCapabilities.visibility`, and its `Form` is then the sub-submitter of `VisibilityForm.tsx`, implemented with the owner's capability, which takes the implementation params, gives the rule the matrix and shows what it is given as children above the editor. See `mailServer/components/mailOwnersVisibility.ts`. An owner of a double level visibility in the contract form gives `implementDoubleLevelVisibilityComponents` the capabilities of its whole implementation, `capabilities: newsCapabilities.visibility`, with its wording, and the factory implements each level's sub-submitter of `DoubleLevelVisibilityForms.tsx` with the capability at its key. Its `Forms` takes the implementation params once, gives the rules the matrix as on the server, and places each level inside its own submitter, which shows it to those it lets in. See `news/newsVisibility.ts` and `EditNews.tsx`. An owner not yet moved gives each level its update action and `updateAuthorizer`, as before, and its `Forms` takes `params`. The form that creates the owner, the one that changes it and the text describing it import that one object, so they cannot say different things. Nothing outside `Visibility/` renders `VisibilityMatrixEditor` or `VisibilityAdmin`. Who a visibility lets in is put into words by `describeVisibility` beside them, and by nothing else. It says of each group which of its memberships are meant, as the editor's chip does. `visibilityWarnings` beside it is what the editor warns of a visibility that lets no one in but may still be saved. A server component cannot reach into the object, so it renders a client component that does.
- **Account flows on the frontend** have a factory too, `implementAccountFlowComponents` in `src/app/_components/AccountFlows/AccountFlowComponents.tsx`, the counterpart of `implementAccountFlows`. Its forms are sub-submitters of `accountFlowsContract`. A kind of account binds it once with the capabilities of its implementation, `capabilities: authCapabilities.accountFlows`, which the factory implements each sub-submitter with, and what differs between the kinds: the site of the mail, the title and button of the password form, what follows a chosen password and what a verified email shows, which is given the verified account as the sub-contract's entry says it, the same for every kind. It gets `SendResetPasswordEmailForm`, `ResetPasswordForm` and `VerifyEmail`. The user's binding is `userAccountFlowComponents.ts` in the auth page kit's components, and the company user's is `companyUserAccountFlowComponents.ts` in `(careers)/career/(company-auth)/`. Each holds the bound object in a const named after the file and exports every component as a plain const of its own, so a server page renders them straight. `Mount` is what each component is given besides its own props such as the token: the page kit's config for a user, and nothing for a company user. The two kinds' implementations are of the very same entries and rules and are told apart by their contracts' names, so one kind's action in the other's capabilities is refused. The factory takes every kind's implementation, so it does not tell which kind binds it; the token audiences refuse a token of the other kind on the server.
- **`bypassAuth: true`** skips the authorizer of a top-level operation when calling it from trusted server code, such as NextAuth callbacks or seeders. Clients cannot set it; `makeAction` never passes it.
- An operation called inside another operation inherits its context through async local storage: the prisma client or transaction, the session, and `bypassAuth`. Pass `prisma: tx` explicitly to run one inside a transaction.

### Service Folder Structure

Each service domain follows a standard file layout. See `src/services/omegaquotes/` as the canonical example:

```
src/services/[domain]/
├── constants.ts    # Domain constants and config values: env vars, field selections
├── contract.ts     # defineContract(): the schemas and the rule of each operation
├── operations.ts   # defineOperation() calls, exported as `{ ... } as const`
├── schemas.ts      # Plain Zod schemas: the field objects the contract picks from
└── types.ts        # TypeScript types specific to this domain, if needed

src/app/_capabilities/[domain]/
├── actions.ts      # 'use server': makeAction() wrappers, one per operation
└── capabilities.ts # defineCapabilities(): the contract joined with its actions, for the frontend
```

A service not yet moved to the contract form has no `contract.ts` and no `capabilities.ts`, except one that has some of its operations in the contract form before it is moved itself: an implementation of a sub-contract in the contract form, or a read a paging context reads through, see [Paging](#paging). Its `contract.ts` and `capabilities.ts` hold those keys alone, and its `capabilities.ts` takes the actions from the service's own `actions.ts`. News is one, with its `visibility`, the read of its archive, `readOldPage`, and its `search`, events another, with its `saveSetup` and `setPublished`, whose actions are the ones in `_capabilities/events/actions.ts`, the read of its archive, `readManyArchivedPage`, the read of who administrates an event, `adminVisibility`, and its `search`, and so are the user's `auth` and the company user's `careers/companies/users/auth`, with only their `accountFlows`, `users`, with only its `vevenMailAddress` and `search`, the group types, with only their `groupType` and `migration`, and the interest groups with their `cmsParagraphs` and `search` too, the cabin booking, with only its `cmsParagraphs`, and the committees with their `chatSpace` and `search` too and `reorder`, the order they are listed in, whose form is of the `order` kind, and the manual groups with all but their member management, `manualChat`, with its `chatSpace` and `chatSpaceName`, `events/notifications`, with only its `createNotification`, and `articleCategories`, with its `visibility` and its articles, `article` and `articleSections`. The owners of a special notification channel hold its key alone in a `contract.ts` of their own, `careers`, `ombul` and `chat`, or beside the rest of theirs, news, events, omegaquotes and `careers/jobAds`, whose other key is its `search`, and none has a capabilities file for it, since no page reads it: that of `careers/jobAds` is there for its `search`, whose rule the global search's tabs are decided by. Its `actions.ts` is in the service's own folder, its rules are in `auth.ts`, as `Require` chains shared with the frontend, and its `schemas.ts` also exports `fooSchemas.data` and `fooSchemas.params`, keyed by operation. See [Service Layer Pattern](#service-layer-pattern).

Rules:
- **`constants.ts`**: not `ConfigVars.ts` or any other name
- **`operations.ts`**: the exported object must end with `as const`
- **`schemas.ts`**: holds every `dataSchema` and `paramsSchema` the service's operations use, or in the contract form the field objects its entries pick from. See [Operation Naming Conventions](#operation-naming-conventions). No schema is defined inline in `operations.ts`.
- **`contract.ts`**: imported only by the files of its own service, as `./contract`, and by its capabilities file. ESLint refuses it anywhere else, by any alias that reaches it (`@/services`, `@/careers`, `@/cms`), except a sub-contract, which an owner that implements it imports in its `contract.ts`, and the UI of its sub-service under `src/app/_components/` binds with `Form.SubSubmitter`. Elsewhere it is imported as a type alone. A new sub-contract is added to `subContracts` in `eslint.config.ts`.
- **`actions.ts`**: must have `'use server'` at the top; only calls `makeAction()`
- Sub-domains, such as `mail/alias/`, follow the same layout within their subfolder, also under `_capabilities`

### Background Workers

Work that runs outside requests lives in `src/workers/`:

- **`definitions.ts`** defines every worker (`images`, `notifications`, `paymentCompletion`, `unpaidRegistrations`, `ombulStore`, `originalImageStore`, `cacheImageStore`, `untrackedStoreFiles`, `ledger`, `mail`, `chat`) as `{ name, intervalMs, tick }`: what it does, in what order and how often.
- **`types.ts`** holds the `Worker` type that shape follows and `WorkerName`, the names `main.ts` accepts.
- **`main.ts`** is the entrypoint of the `worker` compose service (`npm run worker`). It runs the workers side by side in one process: the loops, the wait between ticks and shutting down on SIGTERM/SIGINT. Naming workers as arguments (`tsx src/workers/main.ts images`) runs only those, so one can be moved into a container of its own from compose alone.

Nothing outside `src/workers/` is called a worker, except the workers of the store, which `definitions.ts` mounts as they are: the `worker` every `implementStore` returns and `untrackedStoreFilesWorker`. See [The store](#the-store).

- **Services** export the units of work, named for what they do, next to the domain logic they use: `processNextImage` (`images/subservice/processingQueue.ts`), `dispatchNextEmailNotification`, `dispatchNextPushNotification` and `sendDueWeeklyDigests` (`notifications/methods/dispatchQueue.ts`), `runNextPaymentCompletionHook` (`ledger/transactions/paymentCompletionHooks.ts`), `requeueNextUnpaidRegistration` (`events/registration/requeueUnpaid.ts`), the ledger sweeper's checks (`ledger/sweeper.ts`), `syncMailServer` (`src/lib/mailServerSync/sync.ts`), and `syncChat` (`src/lib/chatSync/sync.ts`).
- A unit of work that handles one item at a time returns `true` when there may be more waiting, so the worker comes straight back instead of waiting out its interval.
- The mail server sync is how the addresses of the aliases and the users, see [Mail addresses](#mail-addresses), reach the mail server, Stalwart, which cannot read them from the database the way Postfix did. Every minute it makes the server's domains match the sites' mail domains, and the server's view of every alias and every user's address match the database. The sites' domains are the only ones it creates, since `sites.json` is the one list of them. The webmail's host and `forward.<webmail host>` are the mail installation's, so the infrastructure's plan for the server holds them (vivat's `site.ndjson`, and `dev/plan.ndjson` in mail-infrastructure for development) and the sync only looks them up. Without a webmail an alias is a mailing list at its address, with the addresses it reaches as recipients. With one, an alias is a mailbox, since an alias is for correspondence: a group account at the alias's own address (`src/lib/mailServerSync/mailboxes.ts`, matched by address first and by the id the alias remembers second), so members see and answer as the alias. The server lets an address be a mailbox or a list, not both, so the mailbox runs a Sieve script that keeps the mail and sends one copy to a list of the alias's addresses on `forward.<webmail host>`, with a notice at its top that it is answered in the mailbox (`src/lib/mailServerSync/forwarding.ts`). The webmail's host is the domain of the accounts that sign in. The app has no account there: it sends through a listener that asks for no login, see `mail/send/constants.ts`. The sync runs when `EMAIL_ADMIN_URL`, `EMAIL_ADMIN_USER` and `EMAIL_ADMIN_PASSWORD` are set, and keeps mailboxes when `EMAIL_WEBMAIL_URL` is set too (`src/lib/mailServerSync/constants.ts`); the client for the server's JMAP management API is `src/lib/mailServerSync/client.ts`. Code changing aliases, mailing lists or memberships leaves the server to it. A change the server refuses does not stop a run: every step does what it can, and the run throws at its end naming what was refused, so one alias the server will not take does not keep the others from it. The one exception is the domains the mailboxes take: when the server lacks the webmail's domain or the forwarding domain, the run ends there and leaves every alias as it was. It only takes those who no longer receive an alias out of its mailbox first (`revokeMemberships`), so a missing domain never lets someone keep a mailbox they were taken off. Who may open a mailbox is who receives the alias's mail, and the sync is what tells the server: every run it makes the account of each user who has signed in to the webmail a member of exactly the mailboxes of the aliases they receive (`src/lib/mailServerSync/memberships.ts`). The token the webmail signs in with says who the user is and nothing about mailboxes. A user's own address is a mailbox too: the account they sign in to (`src/lib/mailServerSync/userMailboxes.ts`). The server signs a user in by `<username>@<webmail host>`, so the sync keeps that name as an alias of the account and moves the account itself to the user's address, which is why a changed address keeps its mail. A user is given their account ahead of their first sign in, an archived user's is left where it is, and a deleted user's is destroyed. While an address has `forwardsToPrivateEmail` on, its mailbox also sends a copy on: an alias's to the list of the addresses it reaches, a user's straight to their private email. With it off, an alias's mailbox only keeps the mail, and a user's runs no script of ours, so one of their own may run. Without a webmail there is no mailbox to keep mail in, so every address is a list that forwards whatever the setting says. Before each sync the worker gives every user without an address the one they have by default (`giveMissingVevenMailAddresses`).
- The ledger sweeper is the ledger's common failure path. It cancels stale PENDING transactions, reimburses succeeded payments no transaction claimed, and flags what it can't fix for admins at `/admin/ledger-review`. Code using the ledger leaves these cases to it instead of handling them itself.

### Mail addresses

An address on one of our mail domains is a `MailAddress` row, kept by the sub-service in `src/services/mail/address/`. An alias has one, and a user has one, their veven mail address, which is not `User.email`, their private email.

- The owner keeps the address in a column of its own that is a relation to `MailAddress.address`: `MailAlias.address` and `User.vevenMailAddress`. So an address is one owner's, and the owner's column follows when the address changes.
- The sub-contract `mailAddressContract` in `mail/address/contract.ts` has `read`, `update` and `updateForwarding`, and an owner implements it whole on a key of its own contract, with its rule for each and the implementation params that name its row, which `read` takes as its params: `userContract.vevenMailAddress` and `mailAliasContract.mailAddress`. A service gets the operations of its addresses from `implementMailAddressOperations(implementation, { readMailAddress, read, update, updateForwarding })` in `mail/address/implement.ts`, where each entry is given `{ authorizerData }`, the data its rule still needs, required and refused as for an entry's `implement`: `vevenMailAddressOperations` in `users/vevenMailAddress.ts` and `aliasMailAddressOperations` in `mail/alias/operations.ts`. It gets `read`, `update` and `updateForwarding`, refusing an address that is another owner's, and under `internal` the sub-operations `create` and `destroy`, which its own operations call with `internalCall` in the transaction that writes or deletes its row.
- On the frontend, `MailAddressForm` and `MailForwardingForm` in `src/app/_components/Mail/` are the sub-submitters of `update` and `updateForwarding`, and an owner implements each in a client file beside its pages, `vevenMailAddressSubmitters.ts` and `aliasMailAddressSubmitters.ts`, and places the form inside its submitter.
- The domains an address may be on are read by `validMailAddressDomains` in `mail/domains.ts`, from `DomainContext`, so the schemas check a domain the same on the server and in the browser and reach nothing of Node.
- A user is given `<username>@<main domain of Omega's site>` when they are created, with a number after it when that is taken (`vevenMailAddressOperations.internal.createDefault`, a sub-operation nobody asks for). A user admin moves it. An alias's is moved by an owner who may create aliases.
- `forwardsToPrivateEmail` says whether mail to the address is also sent on to the private email of those behind it. The user decides for their own address, and the owners for an alias.
- What an address is on the mail server is the mail server sync's, see [Background Workers](#background-workers). Code changing an address leaves the server to it.
- How mail reaches a node of the flow, an alias, a list, an external address, a group or a user, is the sub-contract `mailTraversalContract`. Its reader depends on the type of node, so `mailTraversalOperations.read` holds one sub-operation for each type, and the service of each node implements its own on its entry `readTraversal`, with its rule for reading the node.

### The store

Files users upload are kept by the store, a sub-service in `src/services/store/`. A file is a `StoreFile` row and its content. The row has a `name`, a `purpose` (`OMBUL`, `ORIGINAL_IMAGE` or `CACHE_IMAGE`) and the `location` of the content: the S3 bucket or the store volume, the `store/` directory.

- A service implements a purpose once with `implementStore({ purpose, allowedExtensions, preferredLocation, owners, repairLost? })`, for example `ombulStore` in `ombul/store.ts` and `originalImageStore` and `cacheImageStore` in `images/subservice/imageFiles.ts`. It gets `createFile`, `readFile`, `storableExtension` and a `worker`, which is mounted in `workers/definitions.ts`.
- The row that owns a file keeps its name in a column that is a relation to `StoreFile.name`, such as `Image.fsLocationOriginal`, and the file is shown at `storeFilePath(purpose, name)` from `store/paths.ts`. Code outside the store never asks where the content is. The route `/store/<directory>/<name>` looks the name up and streams it from wherever it is.
- `createFile` writes to `preferredLocation`, and to the other location when that one fails or no bucket is set. It writes the row on its own, outside any transaction of the caller.
- A service never destroys a file. It deletes or changes the row that refers to it, and the file is then an orphan: a file no row refers to and older than an hour. The worker of the purpose destroys the orphans, moves the files that are not in the preferred location, and reports as an error the files a relation outside `owners` refers to. So a failed write, a rolled back transaction and a deleted row need no cleanup of files.
- A file a row refers to whose content is in no location is lost. The worker finds the lost files among those it moves and among those kept on the volume; the bucket is not gone through. A purpose whose files can be made again says how with `repairLost(names)`: `cacheImageStore` drops the `ProcessedImageFiles` rows of the images concerned, so the image worker processes them again. Without `repairLost` the lost files are reported as an error on every run, with the rows that refer to them, since they are gone until someone uploads them again.
- A new kind of owner is a relation on `StoreFile` in `store.prisma`, listed in `storeFileOwners` in `store/constants.ts`, and a new purpose is an enum value with a directory in `store/paths.ts`.
- `untrackedStoreFilesWorker` destroys content that has had no row for a day, which the other workers cannot see.

### Prisma Schema Organization

Prisma schemas are split into multiple domain-specific files in `src/prisma/schema/`:
- `schema.prisma`: main configuration, generator and datasource
- `user.prisma`, `group.prisma`, `cms.prisma`, and so on: domain models

The Prisma client is generated to `generated/pn-prisma/` outside the src folder.

### Authentication

- Uses NextAuth.js v4 with custom JWT tokens
- Auth configuration in `src/auth/nextAuth/`
- Session management via `ServerSession` and `Session` classes
- Custom visibility and authorization system
- One domain signs users in, the auth domain of `sites.json` (`"auth": true`, or Omega's main domain without one). The app is an OpenID Connect provider there (`src/services/auth/oidc/`), and every site domain is a client of it (`src/auth/sso/`, `src/app/api/sso/`): a site's login link is its start route, the login form itself lives on the auth domain, and the callback starts the site's own session with the same token NextAuth builds (`src/auth/nextAuth/sessionToken.ts`). The pages of the auth kit (`src/app/_pageKits/auth/pages/`) say themselves that they are served there, with `servedOn: 'auth-domain'` on `serverPage`, set in the kit and never in a site's mount; the logout page does not, since it clears the cookie of the domain the visitor is on. `serverPage` sends a request for a page on a domain that does not serve it on to the one that does, with its path and query: such a page to the auth domain, and any other page away from a domain set apart to sign in. Neither the proxy nor `DomainContext.resolveHref` knows an auth page from its path, so a link to one resolves as a page of its site and reaches the auth domain by that redirect. A link that knows its page is served there says so, with `servedOn="auth-domain"` on `SiteLink` or `{ servedOn: 'auth-domain' }` to `siteRedirect` and the site router's `push`, and then goes straight there: the links between the kit's pages do, so a visitor on a domain set apart to sign in stays on it. What must go straight there, the redirects to the login form and the links in the sign up and password emails, uses `DomainContext.authDomainUrl`. `authPagePaths` in `src/app/_pageKits/auth/paths.ts` lists the kit's pages for `authLinks`, checked against the route folders by a test. The clients are in `src/services/auth/oidc/clients.ts`: the site domains, the webmail of `EMAIL_WEBMAIL_URL`, and the chat's sign in of `CHAT_AUTH_URL`, see [Chat](#chat). The provider's endpoints are service operations behind `apiHandler` (`src/app/api/oidc/`). `oidcScopes` in `scopes.ts` is the one table of scopes: which clients may have each, its claims and how each claim is read, so the mail scope `urn:ietf:params:oauth:scope:mail`, which the mail server refuses a token without and which brings no claim, is one entry given to the webmail alone. `oidcProtocol` in `constants.ts` names the protocol's fixed values once and `oidcWireNames` in `wire.ts` the parameters' spelling.

### Chat

The chat is a Matrix homeserver outside this repo, in chat-infrastructure. The code uses Matrix's words: a space is a group of rooms with a member list, a room is where messages are written, and the homeserver is the whole installation.

- **Signing in.** The chat signs its users in through the provider on the auth domain. Its sign in service, MAS, is a client there, named by the host of `CHAT_AUTH_URL` (`src/services/chat/constants.ts`). Left unset, there is no chat.
- **Chat users.** A user's account on the chat is a `ChatUser` row (`src/services/chat/users/`), and a user without one is not on the chat. Signing in to the chat is what gives a user theirs: the chat client of the provider has `beforeCode`, which calls `chatUserOperations.optIn` before the code is issued. No other code creates one.
- **The localpart.** `ChatUser.localpart` is what stands before the colon in the user's Matrix id. It is made from the username once (`localpart.ts`) and never changes, since Matrix does not let it. The token tells MAS which it is, as the claim `chat_localpart` of the `chat` scope, which only the chat's sign in is given. So this app decides what a user is called on the homeserver, and the homeserver never names one itself. A deleted user's `ChatUser` stays, without a user: that is what tells the sync to deactivate the account, and it keeps the localpart from ever being another user's.
- **Chat spaces.** A space is a `ChatSpace` row and its members `ChatSpaceMember` rows, kept by the sub-service in `src/services/chat/spaces/`. Its schemas are two sub-contracts in `subservice/contract.ts`: `chatSpaceContract`, which every owner implements whole on the key `chatSpace` of its contract with a rule for each entry, and `chatSpaceNameContract`, the space's `update`, which only an owner whose spaces are not named after something else implements, on the key `chatSpaceName`. A service that owns spaces gets its operations from `implementChatSpaces(fooContract.chatSpace, { purpose, ownershipCheck, ruleData })`: `read`, `readMembers`, `destroy`, `addMembers` and `removeMembers`, and for the rooms of a space `readRooms`, `createRoom`, `updateRoom`, `destroyRoom`, and `addRoomMembers` and `removeRoomMembers` for a private room, each running its entry's rule and refusing a space that is another owner's, and under `internal` the sub-operation `create`, which it calls in the transaction that writes its own row, and `read`, `readRooms`, `readMembers`, `update` and `destroy` for its own server code. `implementChatSpaceName(fooContract.chatSpaceName, { ownsSpace, ruleData })` gives `update`. Only users with a `ChatUser` can be members, and `readAddableUsers` reads them a page at a time for whoever sets a space's members: the picker in `AddUsersPopUp` reads from it, through `UserDetails.readPage`, and not from the user list's own partitions, which show a former student to a user admin alone. `SpaceAdmin` (`src/app/_components/Chat/SpaceAdmin/`) is where a space's rooms and members are managed, and `SpaceName` where it is renamed. It knows no owner: its forms are sub-submitters of the two sub-contracts (`SpaceSubSubmitters.tsx`), and an owner binds it once in a `'use client'` file beside its page with `implementSpaceAdmin({ capabilities: fooCapabilities.chatSpace })`, which implements each of them with the capability at its key and gives `SpaceAdmin`, which takes the implementation params and the rules' data once and places every form of it, and an owner's own members section put in place of its list, inside the owner's submitters, and `AddMembersPopUp`, the pop-up that adds members, reading through the owner's `readAddableUsers`. An owner of the name makes its submitter with `SpaceNameSubSubmitter.implement(fooCapabilities.chatSpaceName.update)` and places `SpaceName` inside it. A form whose rule refuses renders nothing. Who administers a space is never stored: the owner adds how its admins are read to `chatSpaceAdmins` in `admins.ts`, by its purpose, and the sync asks on every run. The owner may also name those a space has as members without anyone adding them, in `chatSpaceStandingMembers` beside it: the sync gives each a member row and takes none away, so one who is named no longer stays until they are removed.
- **A space's notification channels.** A space has two channels, `ChatSpace.mentionsNotificationChannelId` and `allNotificationChannelId`, with the purposes `CHAT_SPACE_MENTIONS` and `CHAT_SPACE_ALL`: one for the messages that mention a user and one for every other message in its rooms. Neither offers the weekly mail: mentions offer mail and push, and every other message push alone. They sit under the special channel `CHAT` (`src/services/chat/chatNotificationChannel.ts`) and are kept by `chatSpaceNotificationOperations` in `src/services/chat/spaces/notifications/`, which says once what a channel of each purpose is, as `channels` to `implementNotificationChannelsForPurpose`: the special channel it sits under, its description and the methods it offers. Making one is then `internal.createAsConfigured` with its name, as an event's channels are made too. The sub-service calls its `internal` operations: the channels are made with the space, renamed with it, and removed by the chat sync when it deletes the space's row. A test makes a space with `createChatSpace` from `tests/chatSpaces.ts`, since a row made by hand has no channels. Nothing is sent in them yet.
- **Hearing from the homeserver.** The app is the homeserver's application service, so Synapse sends it every event in every room, at `/api/chat/appservice` (`CHAT_APPSERVICE_PATH`), signed with `CHAT_HS_TOKEN`. The route under `src/app/api/chat/appservice/` answers the transactions of Matrix's application service api and nothing else, and the proxy lets it through for a host that is no site's, since the homeserver asks by the app's name inside the cluster. `chatAppserviceOperations.receiveTransaction` (`src/services/chat/appservice/`) keeps the messages as `ChatRoomMessage` rows, with who wrote, where and who is mentioned, and never what is said: those written in the rooms of the spaces by their room, and those written outside every space, in direct messages and the group rooms users make themselves, by the Matrix room they were written in (`standaloneMatrixRoomId`), since the app keeps no row for such a room. Everything else is let go: edits, and what is written in the room a space itself is or in a room being destroyed. A message that is removed before it is notified of is forgotten. Without the token set, nothing is taken, and production refuses to start on the development token. The chat sync then makes a notification of each kept message (`notifyOfMessages` in `src/lib/chatSync/messages.ts`): one that mentions someone goes in the space's channel for mentions, to those mentioned, and any other in its channel for every message, to the others in the room. It asks the homeserver who is in the room, so nobody outside it is notified, and the one who wrote never is. A mention of the whole room counts only from one the room's levels let mention it, which is a moderator, and is any other message otherwise. A message is notified of within the hour or not at all: one that keeps failing, and what piled up while the homeserver or the worker was away, is let go. A notification says who wrote and where, and leads to the user's chat page. Outside the spaces there is one channel for everything, the special channel `CHAT_DIRECT_AND_GROUP` under `CHAT` (`src/services/chat/directAndGroupNotificationChannel.ts`), which offers mail and push. What one user wrote in one room since the last run is one notification there, to the others in the room and to those invited to it, since one who is written to for the first time is not in the room yet. The bot is in no such room, so the sync reads it as an admin of the homeserver (`readStandaloneRoom`). A room of two without a name is a direct message, "skrev til deg", and any other a group.
- **A committee's chat space.** A committee may have one space, `Committee.chatSpaceId`, kept by `committeeChatSpaceOperations` in `src/services/groups/committees/chatSpace.ts`. An active admin of the committee or `COMMITTEE_ADMIN` creates it, destroys it and manages its rooms and members. It is named for the committee and follows its name, and is destroyed with it. Its standing members are the committee's active members and its admins the active admins (`chatSpaceRoles.ts`), so a new member is in the space and a new leader moderates its rooms without anyone touching the chat. A membership that ends takes nobody out: they stay until they are removed on the committee's chat page. That page is `/committees/[shortName]/chat`: it mounts `CommitteeSpaceAdmin` (`committeeSpaceAdmin.ts` beside it) for the rooms, and shows the people the committee's own way in its `membersSection`, `ChatSpacePeople`, with the sub-service's `AddMember` and `RemoveMember` and the bound `CommitteeAddMembersPopUp`.
- **Manual chat spaces.** A space that is no committee's is a manual one, kept by a service of its own, `src/services/manualChat/`, which implements the chat spaces as the committees do. `MANUAL_CHAT_SPACE_ADMIN` creates, renames and destroys them and picks each space's admins, the `ManualChatSpaceAdmin` rows. An admin sets the space's members and rooms and moderates its rooms, and changes nothing else about it. The spaces are listed and made at `/admin/chat-spaces`, and one is managed at `/admin/chat-spaces/[spaceId]`, which mounts `SpaceName` inside `ManualChatSpaceNameSubmitter` and `ManualSpaceAdmin` (`manualSpaceAdmin.ts` beside it), and beside them who the admins are, which `AddUsersPopUp` picks with the service's own `addAdmins`. That page is guarded by the service's own rule and not by the admin navigation, since a space's admins need hold no permission. A user finds the spaces they are an admin of on their own chat page.
- **A user's chat page.** `/users/[username]/chat` is theirs alone: a link to the chat client, whose origin is `CHAT_CLIENT_URL` (`chatClientOrigin` in `src/services/chat/constants.ts`, left unset there is no link), their subscription to the `CHAT` channel and to the one for direct messages and group rooms under it, and the spaces they are in (`chatUserOperations.readSpaces`), each with their subscription to its two notification channels, all set with the same `UpdateNotificationSubscription` as on the notifications page. Neither channel is given a subscription when someone joins a space: both follow the channels above, so a user who wants nothing from the chat turns the `CHAT` channel off with its sub-channels.
- **The chat sync.** The operations only write rows. The `chat` worker runs `syncChat` (`src/lib/chatSync/`) every 15 seconds, which makes the homeserver follow, so code changing a user's name, a space or its members leaves the homeserver to it. It runs when `CHAT_HOMESERVER_URL`, `CHAT_SERVER_NAME`, `CHAT_AS_TOKEN`, `CHAT_MAS_URL` and `CHAT_MAS_CLIENT_SECRET` are set (`constants.ts`). `sync.ts` is the run: the accounts (`accounts.ts`) and then the spaces (`spaces.ts`). For a space it reads what the rows want and what the homeserver has, and `planSpaceChanges` in `spaceChanges.ts` turns the difference into a list of changes, which touches neither the database nor the homeserver. `client.ts` is the homeserver as the app acts on it, and `Homeserver` there is what the sync asks of it, which the tests answer with `tests/fakeHomeserver.ts`. A change the homeserver refuses does not stop a run: the rest is done, and the run throws at its end naming what was refused.
- **What the sync does and leaves.** An account gets its user's name, and a deleted user's account is deactivated. A space is created, named, given the members of its rows who have an account and are not archived, and emptied of anyone else. A room of a space is a `ChatSpaceRoom` row: the sync creates it as the bot, names it, lists it in the space and destroys it when the row is marked destroyed. The members of the space let themselves into its rooms, and whoever is in one without being in the space is taken out. An invitation counts as being in: the sync invites and then joins as the user, and takes back an invitation whose join failed once its holder is not to be there. A room that is destroyed is closed to the space's members before it is emptied. A private room (`ChatSpaceRoom.isPrivate`, chosen when it is made) is the exception: only those picked for it, its `ChatSpaceRoomMember` rows, are in it, the sync puts them there, and nobody else is shown it. A member removed from the space loses those rows with the membership. The space's admins hold `ROOM_MODERATOR_LEVEL` in its rooms, which removes what others wrote and pins messages. Every other change to a space or a room of one is the bot's, so nobody adds, removes or renames a room in the chat itself. Direct messages and group rooms outside the spaces are their makers' and the sync leaves them alone. It does not set pictures yet.

### Company users

A company user is a person who acts for a company on the career site. It is an account of its own, the `CompanyUser` model, and not a `User`: it belongs to one company, has no memberships and holds no permissions beyond those of a visitor.

- **The session.** A session belongs to a user, to a company user or to no one, and never to two of them. `SessionType` in `src/auth/session/Session.ts` is typed so: a session with a `companyUser` has `user: null`, and only a session with a user has memberships, which are the empty list for the other two. `session.user` therefore still means an Omega user everywhere. `Session.fromToken` builds the session a cookie carries and is the one place the kind is decided.
- **Authorizing.** `Require` has `.companyUser()`, `.companyUserId()`, `.companyMember()` and `.companyAdmin()`. The company and whether the user is its admin are on the session, as memberships are, so the checks ask no database. A company user who is turned away gets `UNAUTHORIZED`, not `UNAUTHENTICATED`, and is not sent to the login. The career site's `/profile` sends a company user to their own page under the company.
- **Signing in.** A company user signs in with email and password on the career site alone, at `/career/company-login`. A visitor finds it under "Logg inn" in the career site's navigation, beside the student's login, and in its footer. NextAuth has a credentials provider of its own for them, `company-credentials`, beside the user's (`src/auth/nextAuth/companyCredentials.ts`). `loginProviders` in `authOptions.ts` is the one place that says where NextAuth offers each login: the company login on every domain that serves the career site, and the user's logins on the auth domain alone. With a dedicated auth domain, the career site's domain offers the company login and the auth domain the user's. Without one, Omega's main domain is the auth domain and serves the career site under `/career`, so it offers all three. The form is served on the career site, so NextAuth starts the session on the domain the visitor is on. Its `authorize` refuses a request that already carries a session. Feide has no part in it. The OpenID Connect provider and a site's start route treat a company user as not signed in, through `readUserSessionToken`, so the session never reaches another domain. The token is built in `companySessionTokenOf` and ends when the company user is deactivated, removed or ends their sessions, which a new password and a changed role do by bumping `CompanyUser.sessionEpoch`.
- **Accounts.** Choosing a password by mail and changing an email with verification are the same steps for a user and a company user. Their schemas are the sub-contract `accountFlowsContract` in `src/services/accountFlows/contract.ts`, which each kind implements whole on the key `accountFlows` of its own contract, with `Require.nothing()` for each, and their steps are written once in `src/services/accountFlows/implement.ts` as `implementAccountFlows(flows, kind)`, where a kind says where the account is stored, what its token audiences are and what its mails say. `userAccountFlows` in `src/services/auth/accountFlows.ts` is the user's and `companyUserAccountFlows` in `src/services/careers/companies/users/auth/accountFlows.ts` the company user's. Each kind has its own token audiences, so a token for one can never act on the other. A company user gets their first password from the same link that replaces a forgotten one, sent from their page under the company. On the frontend `implementAccountFlowComponents` mirrors it, bound once for each kind (see "Account flows on the frontend" above), and nothing under `(company-auth)` imports from `@/pageKits/auth`. A company user is signed in as soon as they have chosen a password, where a user is sent to the login.
- **Elsewhere.** A company user has no use of the other sites. Their layouts show `CompanyUserBand`, which leads back to the career site.

### Path Aliases

The project uses extensive TypeScript path aliases. See `tsconfig.json`:
- `@/lib/*` → `src/lib/*`
- `@/components/*` → `src/app/_components/*`
- `@/capabilities/*` → `src/app/_capabilities/*`
- `@/services/*` → `src/services/*`
- `@/prisma-pn-client-instance` → `src/prisma/client.ts`
- `@/prisma-generated-pn-client` → `generated/pn-prisma/client.ts`
- Many more domain-specific aliases

### Project Structure

```
src/
├── app/                    # Next.js app directory: pages, routes, layouts
│   ├── layout.tsx          # The document and the shared providers, no navigation or theme
│   ├── _components/        # Shared React components
│   ├── _capabilities/      # Actions and capabilities of the services in the contract form, in a tree that mirrors services/
│   ├── api/                # API routes, e.g. NextAuth
│   ├── (omegaweb)/         # Omega's site: its navigation and the user's theme
│   │   ├── admin/          # Admin pages
│   │   └── [feature]/      # Feature-specific pages
│   ├── (careers)/          # The career pages as their own site: own layout, theme and fonts
│   │   └── career/
│   └── (revue)/            # The revue pages as their own site, with RevueShell as their header and footer
│       └── revue/
│           ├── [year]/         # A revue's pages, painted with the theme revueThemeOf derives from its palette
│           └── (static-theme)/ # Every other page, painted with the static revueTheme
├── auth/                   # Authentication and authorization
│   ├── authorizer/         # Authorization classes
│   ├── session/            # Session management
│   └── nextAuth/           # NextAuth configuration
├── services/               # Business logic layer: ServiceOperations
│   ├── users/
│   ├── groups/
│   ├── cms/
│   └── [domain]/           # Domain-specific services
├── prisma/                 # Database
│   ├── schema/             # Prisma schema files, split by domain
│   ├── seeder/             # Database seeding
│   └── client.ts           # Prisma client instance
├── lib/                    # Utility libraries
│   ├── jwt/                # JWT token utilities
│   ├── dates/              # Date handling with Luxon
│   └── paging/             # Pagination utilities
├── contexts/               # React contexts
├── hooks/                  # React hooks
├── styles/                 # Global SCSS styles
└── typings/                # TypeScript type definitions

generated/
└── pn-prisma/              # Generated Prisma client
```

### CMS System

The project includes a custom CMS for content management:
- CMS components in `src/app/_components/Cms/`
- CMS services in `src/services/cms/`
- Articles, sections, paragraphs, images, and links as composable content parts
- Edit mode for authorized users
- **A paragraph is markdown, and the server makes its html.** Its update takes `markdown`, stores it in `contentMd`, and stores in `contentHtml` what `markdownToSafeHtml` makes of it, which drops raw html. Before anything parses it, its schema refuses markdown over `paragraphMarkdownLimits` (`cms/paragraphs/constants.ts`, checked by `costlyMarkdownIssue` in `src/lib/markdown/markdownCost.ts`): its length, its lines, the lines of one block and how deep a line with a list or quote marker nests, where the parser's time grows faster than the markdown. These lower what a save can cost and do not bound it: markdown within them can still take more than a minute to render, and a bound needs a time budget, which is not built yet. A markdown whose html would be longer than `maxContentHtmlLength` is refused too, measured on the parsed markdown before its html is made, since a link definition used many times repeats its address and title. The editor shows why a save was refused. The markdown is CommonMark with GitHub's strikethrough of two tildes, which the server renders with `{ strikethrough: true }`. The rich text editor (`RichTextInput` in `_components/UI/`, tiptap) starts from `contentMd` and says what is typed as markdown, made by `src/lib/markdown/editorMarkdown.ts`, which escapes text so that what is typed is stored as typed. Markdown has no empty paragraph, so a blank line typed in the editor is not stored, and is gone after a reload, from the editor and from the page. A paragraph imported as html has no `contentMd`: the editor starts from its sanitized `contentHtml` (`paragraphEditorContent`), and it is markdown from its first save. That html is why `CmsParagraph` sanitizes `contentHtml` again when it shows it.
- **The editor of a paragraph in edit mode** is given to `CmsParagraph` by its owner. For an owner in the contract form it is `ParagraphEditor` from `Cms/CmsParagraph/DeclaredParagraphEditor.tsx`, a declared form that saves itself, inside the owner's submitter: `editor={<FooParagraphSubmitter><ParagraphEditor cmsParagraph={paragraph} /></FooParagraphSubmitter>}`, with the owner's implementation params and the data its rule needs when it has them. The owner makes its submitter once, as `export const FooParagraphSubmitter = ParagraphSubSubmitter.implement(fooCapabilities.updateParagraph)` at the top of a `'use client'` file beside its pages. See `(careers)/career/about/teamParagraphSubmitter.ts`. `SpecialCmsParagraph` reads the paragraph itself and takes no action: its owner places its submitter around it, and it gives `CmsParagraph` that editor, as `Section.tsx` does with `FrontpageParagraphSubmitter`. An owner of a paragraph not yet moved gives `CmsParagraph` its action as `updateCmsParagraphAction`, and gets `CmsParagraphEditorForm`, which saves itself by hand.
- **The editors of a cms image and a link** are forms of the sub-contracts too, `ImageSubSubmitter` in `Cms/CmsImage/imageSubSubmitter.ts` and `LinkSubSubmitter` in `Cms/CmsLink/linkSubSubmitter.ts`. The image's form stands deep in the editor's pop-up and takes the image picked there, so it is not handed in as a node: an owner in the contract form gives `CmsImage` or `CmsLink` no action, and places the submitter it made with `ImageSubSubmitter.implement(...)` or `LinkSubSubmitter.implement(...)` around the image or the link, or around `SpecialCmsImage` and `SpecialCmsLink`, which take no action. See `(omegaweb)/(frontpage)/frontpageCmsSubmitters.ts` and `Section.tsx`. An owner not yet moved gives its action as `updateCmsImageAction` or `updateCmsLinkAction`, and gets the form of before.
- **The editor of an article** is made for an owner in the contract form by `implementArticleEditor({ capabilities: fooCapabilities })` in `Cms/Article/ArticleEditor.tsx`, which implements a sub-submitter of every entry of the article's and the section's sub-contracts with the capability at its key, and gives `ArticleEditor`. The owner binds it once in a `'use client'` file beside its page, as `cabin/cabinArticleEditor.ts`, and places it around `Article`, which it then gives no actions, with the implementation params and the rules' data once and the image rules' data apart, as `image={{ authorizerData: { linkedImageCollection: null } }}`. Every part of the article that saves is a form inside the owner's submitter of its entry: the name, edited in place, each button of a section's toolbar, adding a section or a part, and removing a part, which asks on its button first. The order of the sections is dragged and saved through `useAction`, the one save of the article not through a submitter, until a form that saves itself no longer rebuilds what an `order` field holds. `Article` and `ArticleSection` still take `actions`, for the owners not yet moved.
- **The editor gets no feature markdown cannot say**, such as underline, colours or tables, since the markdown is what is stored. A feature that markdown can say is added to both directions of `editorMarkdown.ts` and to the syntax the server renders.

## Important Patterns

### Comment Style

This applies to every comment you write in code, not to this file's own prose.

- Be brief. Don't explain the obvious: only write a comment when it says something the code doesn't already show, such as a non-obvious reason, a hidden constraint, or a workaround.
- Avoid inserted asides, such as parentheses or em-dashes used mid-sentence. Write linear sentences instead, using a plain connecting word such as "which", "so", "since", or "for example".
- Keep a clear, linear structure: one idea per sentence, in the order the reader needs them.

### Server-Only Code

Files that must run only on the server import `'@ow-server-only'` at the top. This prevents accidental client-side execution of sensitive code.

### Awaitable callbacks

A callback whose result is only awaited is typed `Awaitable<T>` (`T | Promise<T>`, from `@/lib/awaitable`), so callers with nothing to wait for pass a plain function rather than an `async` one or `Promise.resolve(...)`. Keep `Promise<T>` only where the promise itself is needed (`.catch`, `prisma.$transaction`, a third-party type).

### Dates and Timezones

Server-side code (services, lib, server components) only ever works with real instants —
comparisons, storage and duration arithmetic via `Date`/`Date.now()`/`.getTime()`. It never reads
or constructs calendar/clock fields (day, month, hour, ...) through the host's local timezone: the
server always runs in UTC, so local fields there are meaningless. Display is the only place a
timezone matters, and it must always be explicit — normally `Europe/Oslo`, since almost everything
shown (event times, deadlines, transaction timestamps) is org-wide and must look the same to every
viewer, not shift with their device's zone. The one sanctioned exception is native HTML
`date`/`datetime-local` `<input>`s, which are inherently browser-local by the input itself
(`DateInput`/`displayDefaultInputValue.ts`).

- Never `new Date(year, month, day, ...)` — it reads its fields in the host's local timezone.
  Use an ISO string, `Date.UTC(...)`, instant arithmetic (`Date.now() + ms`), or Luxon's `DateTime`.
- Never call local getters (`getDate`, `getMonth`, `getFullYear`, `getHours`, `getMinutes`,
  `getSeconds`, `getDay`) in `src/services/**` or `src/lib/**` — use the `getUTC*` equivalents, or
  `osloDateTime(date)` from `@/lib/dates/oslo` (a Luxon `DateTime` fixed to Europe/Oslo) when you
  need individual fields for display.
- Never call `.toLocaleString()`/`.toLocaleDateString()`/`.toLocaleTimeString()` without an explicit
  `timeZone` — use `displayDate(date)` from `@/lib/dates/displayDate` for a ready-made Norwegian
  string, or pass `{ timeZone: 'Europe/Oslo' }` yourself.

All three are enforced by ESLint at `error` severity (`eslint.config.ts`). See the wiki's
"Dates and Timezones" page for the full rationale.

### Concurrency

Pick the simplest mechanism that satisfies the requirement, from the top of this list down - never
reach for a stronger one "just in case" once a simpler one already works.

| Requirement | Mechanism |
|---|---|
| An invariant the database can enforce directly (uniqueness, a foreign key, a `CHECK`) | A database constraint, not application logic |
| A single read-modify-write that can be expressed as one statement | An atomic SQL statement, not a separate read then write |
| Protecting specific existing rows for the rest of a transaction | A row lock (`SELECT ... FOR UPDATE`) |
| Coordinating work or a logical resource with no row to lock | An advisory lock (`takeAdvisoryLock`/`takeAdvisoryLockOnId`, `src/lib/advisoryLocks.ts`) |
| Correctness depends on the relationship between several reads and writes, not just on protecting individual rows | A stronger isolation level (`SERIALIZABLE`), possibly alongside row locks |
| Keeping two related writes consistent with each other | One database transaction, with the right constraints |

- Keep transactions short: locks are held until the transaction ends, and a long transaction increases
  contention for everyone else.
- Retry correctly: handle a serialization failure (Postgres `40001`) or a deadlock (`40P01`) by
  retrying the whole transaction where that is the right response, not by surfacing it as a user error.
- Acquire multiple locks in a consistent order (e.g. ascending id) to avoid deadlocks.

### Error Handling

- Service operations use custom error classes from `src/services/error.ts`
- `Smorekopp`: base error class for service errors
- `ParseError`: validation and parsing errors
- Error handling is managed internally by the ServiceOperation system via `makeAction()`

### Calling Services from the Frontend

**IMPORTANT**: client components (`'use client'`) must NEVER import from `operations.ts`. They call server actions from `actions.ts`, which is in the service's folder, or for a service in the contract form in `src/app/_capabilities/[domain]/`, where `capabilities.ts` beside it holds each action with its rule. Operations are server-only: they build on `serviceOperation.ts`, which imports `'@ow-server-only'`.

Server components do the opposite: pages, layouts and other server components import from `operations.ts` and call operations directly, not through actions. A read action exists only when a client component needs it, so don't add one for a page.

#### Pages: `serverPage`

Pages are built with `serverPage` from `@/app/ServerPage`. The example below is trimmed from `src/app/(omegaweb)/omegaquotes/page.tsx`:

```tsx
import { omegaquoteOperations } from '@/services/omegaquotes/operations'
import { omegaquoteCapabilities } from '@/capabilities/omegaquotes/capabilities'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: () => omegaquoteOperations.readPage({
        params: { paging: { page: { pageSize, page: 0, cursor: null }, details: undefined } },
    }),
    capabilities: (_, session) => ({
        canCreate: {
            capability: omegaquoteCapabilities.create,
            authorizerData: session.user ? { userId: session.user.id } : null,
        },
    }),
    metadata: () => ({ title: 'Omegaquotes' }),
    render: ({ data: quotes, capabilities, session }) => (
        <PageWrapper headerItem={
            session.user && capabilities.canCreate.authorized && <CreateOmegaquoteForm userId={session.user.id} />
        }>
            <OmegaquotePagingProvider startPage={{ pageSize, page: 1 }} details={undefined} serverRenderedData={quotes}>
                <OmegaquoteList serverRendered={quotes.map(quote => <OmegaquoteQuote key={quote.id} quote={quote} />)} />
            </OmegaquotePagingProvider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
```

- `operation` loads everything the page needs. It runs inside a service context seeded with the request's session, so operations called in it pick the session up without it being passed. It runs once per request, shared by the page and `generateMetadata`.
- A service error thrown from `operation` renders `ServiceErrorView` in place of the page; `NOT FOUND` becomes `notFound()` and `UNAUTHENTICATED` redirects to login. Wrap calls whose failure should not take the page down in `withFallback(promise, fallback)`. It falls back on every service error; pass the error codes as a third argument to fall back only on those, for example `withFallback(promise, null, ['NOT FOUND'])`.
- Access to the page is decided in `operation`, by the authorizers of the operations it calls, or explicitly: admin pages call `authorizeAdminPage(path, session)`. `capabilities` does not guard the page. It declares what the user may do on it under `can[Something]` keys, and `render` receives the results as `capabilities`. See [Capabilities](#capabilities).
- The page title comes from `metadata`. Don't render `PageTitleSetter` in a page built with `serverPage`.
- A logged-in user who has not finished registering (accepted the terms on `/register`) is sent there by `serverPage` and `serverLayout` before `operation` runs. Only the registration pages pass `allowUnregistered: true`.
- A page is served on its site. Only the pages of the auth kit pass `servedOn: 'auth-domain'`, see [Authentication](#authentication). A request on a domain that does not serve the page is redirected before anything else runs. Every page is built with `serverPage` for that reason too, also one that loads nothing; the logout page is the one exception and sends the request on itself.

#### Layouts: `serverLayout`

Layouts that load data are built with `serverLayout`, also from `@/app/ServerPage`. It works like `serverPage` for layouts. The operation gets `params` and `session`; layouts have no `searchParams`. `render` also receives `children`:

```tsx
export default serverLayout({
    operation: ({ params }: LayoutOperationArgs<{ category: string }>) =>
        articleCategoryOperations.read({ params: { name: decodeURIComponent(params.category) } }),
    render: ({ data: category, children }) => <SideBar category={category}>{children}</SideBar>,
})
```

A layout needs it even when every page under it uses `serverPage`: an error thrown by a layout is not caught by the pages it wraps. Without `serverLayout`, an expected service error, such as an unknown committee, ends up in the error boundary instead of becoming a 404.

The root layout is the exception. It renders the document itself, so it has nothing to show an error view in. It uses `withPageSession` and wraps every read in `withFallback`.

#### Other server components: `withPageSession`

Server components rendered inside a page, such as cards or sections, wrap their operation calls in `withPageSession(async session => ...)` from `@/app/ServerPage`. This sets up the same service context. Errors are not handled there. Wrap calls in `withFallback`, catch them with `handleServiceError`, or let them reach the error boundary.

#### Actions in client components

Action call signatures depend on whether the operation has `paramsSchema`, `dataSchema`, or both:
- No schemas → `action()`
- `paramsSchema` only → `action({ params: { ... } })`
- `dataSchema` only → `action({ data: { ... } })` or `action(formData)`
- Both → `action({ params: { ... } }, { data: { ... } })`

### Authorization in Client Components

In `'use client'` components, use the `useAuthorizer` hook from `@/hooks/useAuthorizer` instead of calling `useSession()` and checking `session.loading` manually. It handles the loading state internally and returns an `AuthResult` with an `authorized` boolean:

```typescript
import useAuthorizer from '@/hooks/useAuthorizer'
import { someAuth } from '@/services/some/auth'

const canDoThing = useAuthorizer({ authorizer: someAuth.operation.data({ userId }) }).authorized
```

For a service in the contract form it takes the capability whole, with the data its rule needs: `useAuthorizer({ capability: someCapabilities.operation, authorizerData: { userId } })`, and `useEditMode` the same.

`useCapability` from `@/hooks/useCapability` decides a whole capability: whether the user may, by its rule, and its action with the params bound, and the implementation params for an owner's implementation of a sub-operation. A declared form calls it for its submitter, see [Form Handling](#form-handling):

```typescript
const create = useCapability(someCapabilities.create, { params: { groupId }, authorizerData: { userId } })
```

`useAction` from `@/hooks/useAction` is how a client component calls an action that is no submit, such as a read on a timer. A submit goes through a submitter, also one with no fields and a new order dragged into place, see the `order` kind under [Form Handling](#form-handling), which the lists not yet moved to it, an article's sections and a group's members, are still to be. The ledger's deposit (`DepositModal`) is owed a submitter too: a card deposit submits Stripe's element before its save and confirms the payment after it, a step around the save that a submitter cannot run yet, and a manual deposit shares its modal, so both are sent through `useAction`, its account as params and the rest as data. It decides the capability's rule as a submitter does, with the data the rule needs, and gives `{ authorized, sessionLoading, run }`. `run` is given the params and data of one call, sends nothing while the user may not and answers as the server would refuse, `UNAUTHENTICATED` when no one is signed in and `UNAUTHORIZED` otherwise, and `sessionLoading` tells a refusal while the session loads from one that stands. It checks the data with the capability's schema as a form does, and gives what the action gave. The capability of an owner's implementation of a sub-operation is given its `implementationParams` once, beside `authorizerData`, as an owner's submitter is, for a sub-service's factory that reads through its owner, as `SpaceAdmin`'s reads those who can be added. See `OmegaIdElement.tsx`:

```typescript
const generate = useAction(omegaIdCapabilities.generate, { authorizerData: { userId } })
const token = await generate.run({ params: { userId } })
```

Never do this manually in client components:
```typescript
const session = useSession()
const canDoThing = !session.loading && someAuth.operation.data({ userId }).auth(session.session).authorized
```

### Paging

A list that loads more as it is scrolled is a paging context, made once at the top of a `'use client'` file in `src/contexts/paging/` with `generatePaging`, which gives the context and its provider. A service in the contract form gives the capability of its page read, whose params are `readPageInputSchemaObject(cursor, details)` and nothing else, as `src/contexts/paging/OmegaquotesPaging.tsx` does:

```typescript
export const [FooPagingContext, FooPagingProvider] = generatePaging({
    capability: fooCapabilities.readPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
```

- The provider reads each page with `useAction`, so it decides the rule as a submitter does, with `authorizerData` as a prop of the provider when the rule needs data. It asks for no page while the session loads, nor for one the rule refuses, whose refusal is then the pager's error, as the server's would be. The rows, the cursor and the details are typed from the capability.
- The page reads the first page with the operation and gives it as `serverRenderedData`, with `startPage` and `details`. A client component reads the context with `EndlessScroll` and changes the details with `setDetails`.
- A service not yet in the contract form gives a `fetcher` around its action in place of the capability: `fetcher: ({ paging }) => readFooPageAction({ params: { paging } })`.

### Capabilities

What the user may do on a page is declared as capabilities: `can[Something]` keys, each mapped to an operation's capability with the data its rule needs, or to a bare rule for a service not in the contract form, decided for the session into `AuthResult`s. The types and helpers live in `src/auth/authorizer/capabilities.ts`. A `capabilities.ts` under `src/app/_capabilities/` holds what a service declares for each of its operations, and a page hands one of them whole, as in `canCreate: { capability: fooCapabilities.create, authorizerData: { userId } }`.

- Pages and layouts declare capabilities in `serverPage`/`serverLayout`'s `capabilities: (data, session) => ({ canEdit: { capability: fooCapabilities.update, authorizerData: { ... } } })`, and read them in `render` as `capabilities.canEdit.authorized`. `authorizerData` takes what `useCapability` takes: it is required when the rule needs data and refused when it needs none, and the compiler holds it to the capability's own rule. `params` and `implementationParams` are refused, since only the rule is decided. A rule that needs the session's own user takes the `session` argument, and a page that may have no user gives `null`, which refuses the capability with the status the session gives, as `UNAUTHENTICATED` to a visitor: `authorizerData: session.user ? { userId: session.user.id } : null`. A service not in the contract form is given as a bare rule, `canEdit: fooAuth.update.data({ ... })`, until it is moved. Don't run `.auth(session)` inline in `render`.
- Server components take one `capabilities: Capabilities<'canEdit' | 'canDestroy'>` prop and read `capabilities.canEdit.authorized`. Never destructure it, and never take `session` to run authorizers in the component, and never take a boolean per ability. A parent passes its own object on when the keys match, as in `capabilities={capabilities}`. It maps them otherwise, as in `capabilities={{ canEdit: capabilities.canEditParagraph }}`. It builds them per item of a list with `runCapabilities(session, { ... })`.
- A nav item (`defineNavDef`, `defineGroupedNavDef` in `src/lib/navDef/`) declares what its page needs as `needsCapabilities: () => [{ capability: fooCapabilities.readMany }]`, a list of requests as a `can…` key takes them, each held by the compiler to its own capability's rule, also in a list of several capabilities. A service not in the contract form is given under `authorizers`, as bare rules, which is deprecated and goes when the services are moved. An item may have both, and is for whoever passes any rule of either, which is what the nav shows and what `authorize` and `authorizeAny` guard its page with. Both keys are functions of a context of the database, for a rule that needs data from it, and the session, for a rule that is told who calls, which takes the signed-in user's id as a page does: `authorizerData: session.user ? { userId: session.user.id } : null`. A nav def gives its items' requests and rules for a session with `needsCapabilities(session)` and `authorizers(session)`, for an item of another nav that leads to it.
- Client components choose. They run the rule themselves with `useAuthorizer`/`useEditMode({ authorizer })`, or `({ capability, authorizerData })` for a service in the contract form, when they know it; the parent passes the ids the rule needs, such as `groupId`. Or they take `capabilities: CapabilitiesJsObject<'canEdit'>` when the rule belongs to whoever renders them, such as the CMS editors, where whether a paragraph may be edited is the owning service's rule. The server side hands those over with `capabilitiesToJsObject(capabilities)`, since an `AuthResult` is a class instance and cannot cross to the client as it is.

### Operation Naming Conventions

In the contract form an operation is made from the entry of its own key, as in `update: defineOperation(fooContract.update, { ... })`, and its schemas and its rule are that entry's. For every `defineOperation({ ... })` call in the other form, the operation key must align with its schema and authorizer keys:

- `dataSchema` comes from `fooSchemas.data` and `paramsSchema` from `fooSchemas.params`, one `fooSchemas` object exported from `schemas.ts`. The key must match the operation name exactly. For example, operation `destroyFoo` uses `fooSchemas.data.destroyFoo` and `fooSchemas.params.destroyFoo`, not `fooSchemas.data.createFoo`. The `implementationParamsSchema` of an implemented sub-operation goes in `fooSchemas.params` too, under the key of the operation it implements. Sub-operations whose schemas are built from implementation fields are the exception: those stay in `defineSubOperation`. A service with no data schemas has no `data` key, and vice versa.
- `authorizer` must reference the same operation name. For example, `fooAuth.destroyFoo`, not `fooAuth.createFoo`.

Data and params are different kinds of input and have separate field objects in `schemas.ts`: `fooSchemas.data` picks from `dataFieldSchemas`, what a user writes, trimmed, length-checked and form-coerced, and `fooSchemas.params` picks from `paramsFieldSchemas`, what identifies the thing acted on, such as ids, names used as keys, or cursors. In the contract form an entry's `data` and `params` pick from the same two field objects, exported as `fooDataFieldSchemas` and `fooParamsFieldSchemas`. Params have looser rules, since a lookup that finds nothing is a NOT FOUND, not a validation error. A field such as `name` may appear in both with different rules; never pick a params schema from `dataFieldSchemas` or the other way round. When operations share the same shape, define a shared variable and reference it from each key:

```typescript
// schemas.ts
const fooRelation = paramsFieldSchemas.pick({ userId: true, groupId: true })

export const fooSchemas = {
    params: {
        createFoo: fooRelation,
        destroyFoo: fooRelation,
    },
}
```

Another service that validates the same kind of input (the auth service taking an email the way the users service does) imports the field object, exported under its service's name (`userDataFieldSchemas`), rather than re-declaring the rule.

### Form Handling

A form is written in one of two ways while the forms are moved from the first to the second.

#### `Form` with `FormData`

`Form` from `@/components/Form/Form` posts the `FormData` of the inputs among its children to an action:
1. Define a dataSchema using `zod-form-data`, imported as `zfd`
2. Create a ServiceOperation with the schema
3. Wrap it with `makeAction()`
4. Call from a client component with FormData

A long form is split with `Tabs` and `FormTab`: the one `Form` holds every value across its tabs and saves them together, and a tab with a refused input is brought forward. Panels stay mounted, so nothing is lost moving between tabs. A `Form` cannot hold another `Form`, so a tab that saves on its own is a `TabPanel` next to it.

#### The declared form

A form of a service in the contract form is declared, with `Form` from `@/components/Form/Declared/Form`. A capability is bound in one file, which gives the form's submitter and its field, and the form is written with those two in any component, also one the server renders. See `src/app/(omegaweb)/omegaquotes/` and `src/app/(omegaweb)/admin/lockers/`.

```tsx
// fooSubmitters.ts, beside the components that use it
'use client'
export const { Submitter: UpdateFooSubmitter, Field: UpdateFooField } = Form.Submitter({ capability: fooCapabilities.update })

// any component
<UpdateFooSubmitter
    params={{ id: foo.id }}
    authorizerData={{ userId: foo.ownerId }}
    submitText="Lagre"
    refreshOnSuccess
>
    <UpdateFooField kind="string" name="name" label="Navn" />
</UpdateFooSubmitter>
```

- **`Form.Submitter({ capability })`** is called at the top of a `'use client'` file, since a schema cannot be passed from a server component to a client component. It binds the capability and nothing else, and returns an object of the submitter, `Submitter`, which is rendered around the fields, the field of that form, `Field`, what that form shows by the value of a field, `Show`, its list, `List`, what renders by some of its values, `Values`, and what renders by what its action gave, `Result`. The file takes the ones the form uses and names each, as a named export of its own: `export const { Submitter: FooSubmitter, Field: FooField, Show: FooShow } = Form.Submitter({ ... })`, since a server component cannot reach into an object exported from a `'use client'` file. ESLint refuses a `Form.Submitter(...)` or `Form.SubSubmitter(...)` that is not the whole right side of such a top-level `export const { Submitter: A, Field: B } = ...`, also one that keeps the object whole, one with a rest element in the braces, one that takes a member into anything but a name, such as a default or a pattern, and one that takes a member under its own name, as `{ Submitter }`, since every member is given a name of the file's own, and a `FooSubSubmitter.implement(...)` that is not the whole right side of a top-level `export const Foo = ...` or of a `const` directly in the body of an exported function whose name starts with `implement`, a sub-service's factory that an owner calls so, such as `implementDoubleLevelVisibilityForms`. In `src` it also refuses a file that calls `Form.Submitter(...)` or `Form.SubSubmitter(...)`, or makes an owner's submitter with `.implement(...)` at its top, without `'use client'` as its first statement. The file of a sub-service's factory, which calls `.implement(...)` inside a function, is held to it only for what it calls at its top. It reads the call as it is written, so it does not see `Form` under another name or a `Submitter` taken out of it. The component that declares the form imports its submitters file, and of `Form` only its parts that bind nothing, such as `Form.Text` and `Form.SubmitButton`.
- The submitter takes `params`, what the capability's params schema takes, `implementationParams`, for an owner's implementation of a sub-operation, and `authorizerData`, the data its rule still needs. Leaving one out is a type error when the capability needs it, and so is giving one it does not need. It decides the capability itself, with `useCapability`, and renders nothing for a user who may not submit. When its params or implementation params change, compared by value so that an object built anew at each render keeps it, the form is made anew and what was unsaved is dropped, so what was typed for one target is never sent to another; a form that saves itself saves it to the old target as it goes.
- Everything else about a form is a prop of the submitter too, given where the form is declared: `title`, `submitText`, which is `Opprett` when left out, `submitColor`, `confirmation`, which asks before it submits, `refreshOnSuccess`, `closePopUpOnSuccess`, `closePopUpDelayMs`, `defaultValues`, `autosave`, `saveBar`, `disabled`, `navigateWith` and `className`. **`disabled`** makes the form's own button, a `Form.SubmitButton`, the save bar's button and the button that opens a confirmation unable to be pressed, and Enter in a field does not submit. It says nothing of why, which is the page's to say, and the compiler refuses it with `autosave`. See `EventPublishing.tsx`. `submitButton={false}` leaves the form's own button out, for a `<Form.SubmitButton>` placed among its children, where the form wants it, which submits that form and shows its wait, check mark and the errors that belong to no field, also in a form with a save bar, whose bar then holds no button. It is the shared button and takes its look, `color`, `className` and `confirmation`, as the form's own button does, and the submitter's `submitColor` when given no colour, so a small button that is a submitter, such as a move or a toggle, looks like what it is. A button that must look like something else, such as an arrow or an icon, is **`<Form.UnstyledSubmitButton>`**, a plain button that submits the form around it with no look of its own, taking `className`, `title`, `aria-label`, `aria-pressed` and `autoFocus`: it cannot be pressed while the form is `disabled`, is marked unavailable while a submit is under way, and counts as the form's button for a field left by pressing it. What the shared button shows of a submit is then placed beside it as pieces that read the same submitter, each nothing when it has nothing to show: **`Form.ShowLoading`**, its children while the form submits, **`Form.ShowSucceeded`**, its children a moment after a submit succeeded, each without children what the shared button shows, and **`Form.SubmitError`**, the error that belongs to no field, which keeps a field's room for it only with `keepRoom`, and with `errorRoom={false}` keeps none and lays its error over what is below it, as a field does. **`revertToDefaultsOnError`**, a boolean given with the capability, as `Form.Submitter({ capability, revertToDefaultsOnError: true })`, and to `Form.SubSubmitter` the same way, false when left out, makes a submit or a save refused by the browser's check or by the server put back what the form started from or last saved, or the defaults given since, so nothing is unsaved after and a form that saves itself does not try again, and still shows why, which a form of an order sets, such as `committeeOrderSubmitters.ts`, and a form that holds text leaves off, so what was typed is kept.
- **`autosave`** makes a form that saves itself, and has no submit button. It renders no `<form>`, since it has nothing to submit, so it may hold other submitters, such as an order whose items hold forms of their own, and Enter in a field does not save it: the leave and the timer do. It takes no `saveBar`, and a `Form.SubmitButton` or `Form.UnstyledSubmitButton` in it throws. It saves a second after the last change, and at once when a field is left, which a tick of a `boolean` field does, or the form is taken away. One save is under way at a time. A save asked for meanwhile, by the timer, a leave or the form being taken away, reads the values at that moment and sends them once the save before has answered, unless a later change has replaced them, so what was typed is saved also when its field is gone by then. An answer to older values never says that newer ones are saved. A save that fails leaves the form unsaved until the next change or the next leave, which try again, and nothing tries on a timer. The errors that belong to no field are shown where the button would be, and with `errorRoom={false}` on the submitter, which only a form that saves itself takes, they keep no room and are laid over what is below the form, as a field's error is, so a refused save moves nothing, as on the committees' order. **`<Form.SaveStatus />`**, placed inside the submitter, shows where it is as an icon in the form's top right corner: nothing before the first change, then not saved, saving, saved or failed. It reads the submitter it is inside through a context that holds the state of the save and nothing of the values.
- **`defaultValues`** is what the fields start as, by name: `defaultValues={{ name: foo.name }}`. The compiler holds them to the names and the types the capability's data schema takes. They are taken again only when they change while nothing is unsaved, see `saveBar` below, so a form that is saved and stays on the page keeps what was typed.
- **A form with no fields** is a submitter with no children: a button that calls the action, with the same wait, check mark, error and confirmation as any form, and nothing for a user who may not. It is how an action that takes no data is called, such as a destroy: `export const { Submitter: DestroyFooSubmitter } = Form.Submitter({ capability: fooCapabilities.destroy })`, rendered as `<DestroyFooSubmitter params={{ id: foo.id }} />`.
- **A field** is `kind`, `name`, `label` and the props of its kind. `kind` says which input of `src/app/_components/UI/` it is: `string` is `TextInput`, `password` is `TextInput` for choosing a password, which hides what is typed, tells the browser not to fill in a saved one, and is not bound by its value, since React writes a bound input's value into its `value` attribute in the page. So it starts empty, and when it mounts it empties what the form holds for it, so that one shown again after it was hidden does not send what it no longer shows, `text` is `Textarea`, `number` is `NumberInput`, `boolean` is `Checkbox`, `date` is `DateInput`, `select` is `SelectString` with its `options`, each a value and a label, which writes its first option, what the browser shows, when it holds a value none of its options has, also no value yet, see `setShown` below, `colour` is `ColorInput`, which writes the colour as `{ red, green, blue }`, each from 0 to 255, as `Zpn.rgbColor()` takes it, and black until one is picked, as the input shows, `file` is `FileInput`, which writes the `File` picked and nothing until one is, so a schema that requires the file refuses the form, and holds none again after a save, since a file input cannot be given one: the file is sent in the data as any value is, and the schema takes it as `z.instanceof(File)`, such as `imageFileSchema`, with a license picked in a `select` as `declaredImageDataFieldSchemas` takes it, whose options the page reads, and `richText` is `RichTextInput`, which writes markdown and is loaded when it is first rendered, since every form has every kind. It sets what makes the markdown and not the markdown, so the form makes it when it reads the value, to save or check it, and not on every keystroke. One that starts from `defaultHtml` sets the markdown of that html as what it starts from, which marks nothing unsaved. What is typed in it is unsaved until a submit has saved it or defaults given again hold it, since the form cannot compare it without making the markdown, so a page refreshed after the editor saves itself does not render it anew, and it keeps its focus and what was typed meanwhile. `name` is a key of the capability's data schema. A field gets its value from the form and sets it there, and shows the first of its errors under it, in a line it keeps for it, so nothing moves when one comes. A field given `errorRoom={false}`, such as the paragraph's editor, which stands alone, keeps no line, and its error is laid over what is below it, on a background. Where the browser has CSS anchor positioning it is fixed to the field, so a pop-up or a table that scrolls does not cut it off, unless a transform, a filter or a containment stands between, and it turns above the field where there is no room below. Elsewhere it stands right below the field, where what scrolls may cut it off. The inputs are used as they are, never copied or restyled for a form.
- **What the compiler holds.** `name` is a key of this capability's schema where the schema takes what the kind writes: a string field fits a key that takes a string, also one that may be left out or be null, and not one that takes a number or one of a few words, a number field fits a key that takes a number, a select fits a key that takes words, numbers or none, with options whose values the key takes, and choices a key that takes a list of words or of numbers, with options whose values the list takes. The other props are those of the kind, and `kind` is one the table has. A misspelt name, a name of the wrong kind and a prop of another kind are type errors. That holds for a `kind` written as one word: a `kind` given as a union of kinds lets the props of any of them through.
- **What is held only when the form runs.** A field reads the form of the submitter it was made with, through a context of that `Form.Submitter` call, and so does a shown part. Under another submitter, or under none, either throws an error that says so. A pop-up's content stands where the pop-up is placed, so a sub-submitter in a pop-up reads the owner's submitter around the pop-up. A form's own submitter is placed inside the pop-up with its fields, since the pop-up is shown outside the `<form>` of a submitter around it. What happens in a pop-up's content also reaches the React parents of the pop-up as events, so a pop-up is not placed inside a form or inside anything that handles a click or a key. A submitter throws when it is rendered inside another that has a button, since the browser submits a form inside a form itself and the values are lost. One inside a form that saves itself is not, since that renders no `<form>`. In development a field whose value the schema drops is an error at that field.
- **A kind is one file and one line.** A kind is `defineKind<{ writes, props }>(emptyValue, Component)` in a file of `Form/Declared/Kinds/`: what it writes to the form, which decides the names it fits, the props it takes beside `kind`, `name` and `label`, and the component that binds an input to its one value. A kind whose writes and props depend on the name, as a select's options are values its key takes, declares an interface with `value`, the values it can hold, and reads `this['value']`, which a field narrows to what the schema takes under its name. See `SelectKind.tsx`. The component is given `label`, its props and `field`, with `name`, `value`, `set`, `setReader`, which sets a value that is costly to make as the function that makes it, `startFromReader`, which sets such a value as what the field starts from and marks nothing unsaved, `setShown`, which sets what the input shows without having been given it, as the select does, and `leave`, and never the form's store. Where the form holds nothing there yet, or holds no change it has not saved, `setShown` marks nothing unsaved, saves nothing and leaves what the form started from as it was, for a soft check and `saved` to read, and the value is sent with the next save. In a form that saves itself that is while no change waits for its save or is being saved, so also after a save that failed, whose next try sends it. Otherwise it follows a change, such as of another field the options are made from, and is a change itself, which a form that saves itself saves once the save under way has answered. A select shown by a change while it holds a value none of its options has therefore writes a change, which hiding it again does not take back. So a select with no default starts at its first option and is not refused as empty, and a select whose value is meant though the session may not choose it anew, such as a link it may not make, offers that value among its options, as `HighlightFields` and `EventPaymentFields` do. The form holds its values by name and cannot say what one is, so `value` is `unknown` and the component narrows it, as with `typeof`, or `hasShapeOf` from `@/lib/fields/hasShapeOf` for a value of a domain shape. It is also handed the `kind` and `name` the field was written with. `Kinds/kinds.ts` is the table, and the field and its types are derived from it, so a new kind is its file and its line there. The empty value of a text field is `''`. A number field has no number that means empty, so its empty value is `undefined`, and its component sets `undefined` when the input is emptied. A schema that requires the number then refuses the form. A schema moved with its form takes a number as `z.number()` and not as `z.coerce.number()`, which read the empty text of a posted form as 0. The compiler does not hold that, since a number field also fits a key that takes a coerced or a nullable number, so it is on whoever moves the form. A date field has no empty value either, and sets the date the browser reads in its input, a date alone as midnight in UTC and a date with a time in the browser's zone, which is what `DateInput` posts in a `FormData` and the server reads. It shows the date it is given in the browser's zone when it is first rendered, as `DateInput` does. A required one that is emptied sets a date that is no instant, which `z.date()` refuses, since a schema that may leave the date out, such as a partial one, takes no date as no change. A schema moved with its form takes it as `z.date()` with a `required_error` of its own, and not as `Zpn.date` or `z.coerce.date()`, and a boolean as `z.boolean()` and not as `Zpn.checkboxOrBoolean`. A select's "none" is the option whose value is `null`, and its key `.nullable()`, not `'NULL'`.
- **A part shown by the value of a field** is declared, never written with state of its own: `<FooShow field="indefiniteDate" is={false}>...</FooShow>` shows what is in it while the field holds that value. The compiler holds `field` to a key of the capability's schema and `is` to a value the schema takes there that is no object, since it is compared with what the field holds. What is hidden is taken away, so a field in it is not sent and keeps what was typed until it is shown again. It reads the value the form holds, which a field gives only once it has mounted, so the field it depends on is given a default value, or the part is hidden until then. A field that can be hidden is optional in its schema, since a hidden field is not sent.
- **A list of rows** is the member `List`, `FooList`. Its children are one row, declared once, and a name inside it is the path with no index, `variants.quotas.places`, which the list resolves to the row it is rendered in. Such a name outside a row of its list is an error in development, since the compiler cannot tell where it is written. The compiler holds a list to a name whose value is a list of objects, and a field in a row to the names of that row. `newRow` is what an added row starts as and `addText` the text of the list's button that adds one, which is left out without it. `reorderable` binds `ReorderableList`, and `after` is shown between the rows and the button. Each row is rendered under a key of its own, so what is typed in a row stays with it when one above it is taken out, and an error at a field of a row moves with it. A list is sent whole, with every key of its rows, also those no field shows such as an `id`, and so is a row's field that is hidden. A client component inside a row reads `Form.useRow()`: its `index`, the `count` of rows, `remove` and the drag `handle` of a reorderable list. A list given whole by a kind gets new keys, and its rows lose their errors. `namedBy` is a key of the row that holds words, by which an error of a row is named when it is shown above the list, since the field it is about is not shown, where there are several rows: `VIP: Kvoten må ha et navn`. See `EventRegistrationFields`.
- **`<FooValues of={['parentId', 'name']}>{([parentId, name]) => ...}</FooValues>`**, the member `Values`, renders what a function of some values of the form gives, for a part that shows more than `FooShow` can, such as a count, a sentence made from several values or a field whose props depend on another's value. `of` is the names, held to the capability's schema as a field's are and resolved in a row as a field's are, and the function is given their values in the same order, each typed as the schema takes it there and `undefined` until it is set. It renders again when one of the named values changes, and for a change of no other field. It never sets a value. With `saved` the values are as the form's last submit saved them, and what it started from before one (a form that saves itself has no submit, and gives what it started from), for a part that acts on a save with what was sent and not with what was typed while the save was under way, such as the company user's sign in after a chosen password (`SignInWhenChosen`). See `EventRegistrationFields.tsx` and `AddNotificationChannel.tsx`.
- **A form's own kinds** are given to `Form.Submitter({ capability, kinds: { ...Form.kinds, map } })`, each made with `Form.defineKind` beside the form, and the field takes them as any kind. A kind may bind a factory's component, such as a visibility's `Field` in its controlled form. See `EventSetupKinds.tsx`. Besides those named above, `choices` is a box for each of its options and writes the values ticked, words or numbers as its key takes, `hidden` sends what it was given and shows nothing, `inPlaceText` is text edited where it is shown, such as a heading, in the frame of `EditableTextField`, given the element it is shown in as `as`, where Enter submits the form once the text has been typed in, and `order` binds `ReorderableList` and writes the order of things that have no fields of their own, their ids from first to last, which fits a key that takes a list of numbers. `renderItem` draws the thing of an id and places the handle it is given, with its place in the order, and `className` and `itemClassName` are the list's. A drop leaves the field, so a form that saves itself saves the new order at once and not a second later. Rows that have fields of their own are a list with `reorderable`.
- **`softCheck`**, given beside the capability as `Form.Submitter({ capability: eventCapabilities.saveSetup, softCheck: eventCapabilities.setPublished })`, is the capability of the operation a soft check stands in the way of. The form runs that check on all the values it holds as they change, each as a save of the values would leave it: one the data schema reads as no change, such as an emptied account select, is what the form started from. A finding is shown at the mounted field of its path, or the one above it, when that field has no error, muted and after a dot of its level, which a screen reader is told in words, and nowhere without such a field. It never stops a save. The compiler refuses a capability with no soft check, and one whose check reads a name the form lacks or takes less there than the form holds. See `eventSetupSubmitters.ts`.
- **`Form.Tab`** is a part of the form on a tab of `Tabs`, and **`Form.Section`** a fieldset with a legend, in one or two columns. **`Form.Text`** holds words, or anything else among the fields that is not a field, such as a paragraph or a small table, and keeps below it the room a field keeps for its error, from the class the field's room is made with (`errorRoomClassName` in `Form/constants.ts`), so it stands as far from the field after it as fields do. It takes `className` for the text's own look, holds no state, and a server component renders it. A plain `p` among the fields keeps no room. A tab with a field that holds an error is marked, and a refused submit brings it forward. A tab with a field the soft check reads has a dot: `I orden`, or the worst level of what the check found at its fields, with the messages in the check's order. **`saveBar`** puts the button in a bar at the bottom that says whether anything is unsaved and offers to discard it, which puts back what the form started from or last saved. A form with a save bar takes no input while a save and its refresh are under way. After a save what was saved is what the form starts from, and when it is given `defaultValues` that differ from the last ones, such as by a page refreshed after the save, it takes them if nothing is unsaved, and otherwise discard puts them back.
- **The UI of a sub-service** knows no owner. It binds an entry of its sub-contract with `export const { Submitter: ParagraphSubSubmitter, Field: ParagraphField } = Form.SubSubmitter({ subContract: cmsParagraphContract.updateContent })`, which gives what `Form.Submitter` gives, typed from the entry alone. The sub-submitter is the form as the sub-service sees it: it takes the entry's `params` and every prop a submitter takes of the form itself, such as `defaultValues` and `autosave`, holds the fields, and never takes implementation params, the rule's data or a capability. An owner makes its submitter from it with `ParagraphSubSubmitter.implement(fooCapabilities.updateParagraph)`, as a sub-operation is implemented, once, at the top of a `'use client'` file beside its pages, named for the owner and the thing, such as `TeamParagraphSubmitter`, or a sub-service's factory does it for the owner, as the double level visibility's does. The capability of any other entry is refused, also one whose schemas are the same, since the implemented entry's mark follows to its capability. The owner's submitter takes the implementation params and the rule's data when the implementation needs them, renders no form, and submits for the sub-submitters under it: it decides the rule with its data and binds the action to the implementation params, and the sub-submitter binds the params. A page places the sub-service's component inside it, also from a server component. A sub-submitter is made anew when its params change, and everything under an owner's submitter when its implementation params change. Each `Form.SubSubmitter` call has a context of its own, which the submitters its `implement` gives provide, so a sub-submitter takes the nearest of its own and throws, naming its entry, without one. `Form.Submitter` gives the same two halves in one component: the form, and what it submits with.
- **`<FooResult>{result => ...}</FooResult>`**, the member `Result`, renders what a function of what the action gave for the last submit that succeeded gives, such as a key that is shown once, and is given `undefined` before one has. It is typed by what the capability's action gives. A sub-submitter's is what its entry says its operation returns, and `unknown` where it says nothing. It is for showing what came back: no component under a submitter runs an effect on a result, since an effect after a save is an attribute of the submitter, as the API key's form closes its pop-up 20 seconds after the key is shown with `closePopUpDelayMs`. See `apiKeySubmitters.ts`, `CreateApiKeyForm.tsx` and `ShownApiKey.tsx`. The one exception is the company user's sign in after a chosen password (`SignInWhenChosen`), until the server signs in, and it is why the hook `useResult` is still in the object, used nowhere else.
- **`navigateOnSuccess`**, bound with the capability, says where to go a moment after a save, from the values saved, the submitter's prop `navigateWith`, plain data such as the config of the pages it goes to, and what the action gave, typed by the capability's action, such as the id of what it made. See `eventSetupSubmitters.ts` and `manualNotificationChannelSubmitters.ts`.
- **No function props, and no hooks for whoever declares the form.** A submitter takes no `onSubmit`, `onChange` or `successCallback`, so a server component can render it. What happens after a save is a prop of the submitter, such as `refreshOnSuccess`. A form refreshes the moment its save succeeds, except one with `closePopUpOnSuccess`, which shows its check mark first and refreshes as its pop-up closes, since a refresh may take the form away. The pop-up closes `closePopUpDelayMs` after the success, two seconds when left out, and a success before it has closed gives it the whole delay again. An effect a form needs and the submitter lacks is added to the submitter as a prop, for every form.
- **The form's state stays in `Form/Declared/`.** Outside that folder only `Form` is imported from it, which ESLint enforces, so no component reads or drives a form's values through its store. The folder's tests are the exception.
- The submitter holds the values of its fields by their `name`. On submit it parses them in the browser with the capability's data schema, through `parseData` in `src/services/parseData.ts`, which the operation parses with too. A refused form sends no request. Otherwise the action is called with the values as they are, never as `FormData`, and the server parses them again. An issue is shown at the field it names, and by the submit button when it names none, whether the browser or the server raised it. A field is checked when it is left, once it has been changed, and after a refused submit the form is checked as its values change. A field left by pressing a button that submits the form, its own, a `Form.SubmitButton` or the save bar's, or the button that opens its confirmation, is not checked on that leave, so its error does not come or go and move the button from under the pointer before the click lands. The press lasts from the mouse down on the button to the next mouse up, which a tap sends too. A moment after the mouse up, once the click has submitted or opened the confirmation, the fields left meanwhile are checked, unless a refused submit has already shown every issue, so a press dragged off the button and released checks them too. A field left by Tab onto the button is checked as any other. A submit while one is under way, or while the check mark of the last one shows, does nothing.

## Testing

- Tests located in `tests/` directory
- Custom Prisma test environment: `tests/PrismaTestEnvironment.ts`
- Test setup in `tests/setup.ts`
- Use `IGNORE_SERVER_ONLY=true` environment variable when running tests
- Use full variable names in callbacks. Single-letter identifiers are not allowed, per the ESLint `id-length` rule. Use the domain name itself, such as `group => group.id` or `user => user.id`, as long as there are no collisions.
