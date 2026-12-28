# The contract

## defineContract

**`defineContract(name, entries)`**, from `src/services/serviceContract.ts`, takes the contract's name and an entry per operation: its `params` schema and its `data` schema, each left out when the operation takes none, and its `authorizer`. `contract.ts` imports nothing of the server, so the browser can import it too.

## The name

**The name** is the service's, such as `'omegaquotes'` or `'applicationPeriods'`, and marks each entry in the types, so it follows to the operation, the action and the capability made from the entry. It is what tells two contracts of the very same entries apart, since an authorizer's type does not hold its permission, so it is a literal, and the compiler refuses a plain `string`, and unique among the contracts, which `tests/services/contractNames.test.ts` holds it to. The mark holds it invariant, so a contract named by a union or a pattern takes the actions of no contract its name covers. At run time each entry holds `name`, the contract's name and its key, as `omegaquotes.create`, and an entry in a group the path of keys to it, as `news.visibility.updateRegularLevel` or `news.article.sections.update`, by which a message names it and the shared cache keeps its answers. Nothing looks a contract up by its name.

## Soft checks

**A soft check** is a second schema on the entry of the operation it stands in the way of, `softCheck`, made with `defineSoftCheck<Input>({ key: true, ... }, check)` from `src/services/softCheck.ts`, which names every key of its input, and an entry and a form take no other schema as one.

Its findings never refuse a value: each has a level, `missing`, which stands in the way of that operation, or `warning`, allowed but rarely meant, carried in the zod issue's `params`, and a path, the field where it is put right. It takes whatever is held at each key, so it runs on whatever a form holds, and its input is the values of the form it is shown in, which the operation reads from what is stored. An issue it did not flag counts as `missing`, so a check that cannot run never lets its operation through.

The operation runs it itself, and refuses with the `missing` messages (`missingOf`), as `eventOperations.setPublished` does with `eventSetupChecks` (`events/setupChecks.ts`) on the stored event, read as the form holds it by `eventSetupCheckedOf` in `events/setupDraft.ts`. The capability carries it, so a page reads it as `eventCapabilities.setPublished.softCheck`.

## defineOperation

**`defineOperation(entry, { read, authorizerData?, operation })`** makes the operation of an entry. Its schemas and its authorizer are the entry's, so it cannot run another authorizer than its own. `read` says whether it only reads, and so what its body is handed, see [A nested call says who it is made for](index.md#a-nested-call-says-who-it-is-made-for). `authorizerData` returns the data the authorizer still needs, and may read the database. Leaving it out is a type error when the authorizer needs data, and so is giving it when the authorizer needs none. It may return more than the authorizer needs, but never a `session`. `transaction` is the flag described in [Services](index.md#key-concepts), and gives `operation` the client it says. It reads the retry guard from the entry, see [Concurrency](../../conventions/concurrency.md#an-act-sent-twice).

## defineForward

**`defineForward(entry, { paramsSchema?, forward })`** makes a read whose only work is to enter other reads, or ask whether it may, for the one it was itself entered for. The entry's authorizer runs first, as for any operation, and is one that needs no data and hands no filter. `forward` is handed the parsed `params`, `enter` and `mayEnter`, and no client, session or `caller`.

`enter(fooOperations.bar, { params })` calls bar for whom the forward was entered for: bar's own authorizer judges the session, bar's body gets its own filter, and a refusal is thrown as from any call, for the forward to catch where the part is to be left out. `await mayEnter(fooOperations.bar)` says whether the authorizer of bar, which takes no params, lets that one in, without running its body, for a forward that then reads all it may in one read with `internalCall`. Both let an internal call of the forward in everywhere.

The compiler takes only what says `read: true`, and another forward, in either, and `enter` refuses anything else at run time too. `paramsSchema` is the entry's schema with further checks.

Make one only for a read that must have the authorizers of other operations judge the one who asks, part by part, and answer with the parts that let them in, and never to get around `read: true` or to learn who asks. There are two: a site's `searchAll`, which `implementSearchAll` makes and which enters each category's search, and `readExpandedOfAllTypes` of the groups, which asks the `readExpanded` of each group type whether it may enter.

## Entries and groups

**A key holds an entry or a group**, and a group holds entries or groups, to any depth, so the leaves are always entries: `defineContract('revueFrontpage', { mainRevueInfo: { read: { authorizer }, article: articleContract.implement({ ... }) } })`. A part an entry does not take is refused at any depth, and an authorizer written in an entry with a check of its own, such as `Require.filter(...)`, keeps the type of its data there as on the contract itself. Below the contract's top no group is keyed as a part of an entry or of a capability, `authorizer`, `params`, `data`, `softCheck`, `implementationParams`, `action` or `name`: such a key takes the part alone, and `action` nothing. The operations and the capabilities have the same shape: `revueFrontpageOperations.mainRevueInfo.article.sections.update`.

## defineCapabilities

**`defineCapabilities(contract, actions)`** joins the contract with its actions, by key, through its groups. An action made from another entry, from another contract or from no entry is a type error, also when the two contracts' entries are the very same. The result has every key of the contract, each with `params`, `data`, `authorizer` and `action`, which is `undefined` for an operation given no action.

## Who imports what

A service's `contract.ts` is imported by the service's own files and by its capabilities file under `_capabilities`, and by nothing else, except a sub-contract, which the contracts that implement it import too. See [Sub-operations](sub-operations.md).

The frontend imports from `@/capabilities/...` and hands a capability whole to what opens it: `Submitter.fromCapability`, and `serverPage`, `serverLayout`, `Suspendful`, `runCapabilities` and `runCapability` for its authorizer alone, as `{ capability, authorizerData }`. A nav item takes them the same way, see [Capabilities](../capabilities.md). `useAction`, `useAllowed` and `PagingContext.fromCapability` take its client capability instead, stepped down to in the service's `clientCapabilities.ts`, see [The forms of a sub-service](../../frontend/forms/sub-services.md).

Nothing else reads a capability's `authorizer`, `action` or schemas, which ESLint refuses in `src` on a name ending in `Capabilities`, as `fooCapabilities.update.authorizer`, and nothing hands its authorizer out bare. What decides one reads its authorizer through `authorizerOfRequest` in `capabilities.ts`, which checks no types, so ESLint refuses importing it outside `hooks/capabilities/decidedCapability.ts` and `navDef.ts`, and `authorizerDecided`, `useAuthorizerDecided` and `useVerdict` of `decidedCapability.ts`, which decide whatever `{ authorizer }` they are given, outside the hooks and `Form/`. A paging reads its pages through the capability of the read, see [Paging](../../frontend/paging.md).
