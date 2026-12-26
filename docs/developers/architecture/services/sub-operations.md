# Sub-operations

**`defineSubOperation(entry, { read, transaction?, operation })`** makes an operation that has no authorizer of its own from an entry of a sub-contract, and says `read` as any operation does, which is what an owner's implementation of it then is: one of a sub-service, such as CMS paragraphs, images, or links, that other services embed and owners implement with an entry of their own, below, or one that only server code calls, which is an entry of the internal sub-contract of its service and is called with `internalCall` alone. An operation that writes through another service's sub-operation is an entry of its own contract, which checks what it must and calls the sub-operation with `.internalCall`, as `eventRegistrationOperations.createDot` checks that the user is registered to the event and gives the dot through the dots' `internal.createInternal`.

## Sub-contracts

**A sub-contract** is the contract of a sub-service: `defineSubContract(name, entries)` in its `contract.ts` holds an entry per sub-operation, with its `params` and `data` schemas and no authorizer. The name tells two sub-contracts of the very same entries apart, and with its key names the entry whose internal calls the shared cache keeps answers of, so it is unique among the sub-contracts and the contracts, such as the sub-service's own name: the compiler refuses a name that is not a string literal, and a test refuses one given twice.

## Which sub-contracts there are

What many rows need alike has a sub-contract, such as a paragraph, a visibility, a mail address or an article. To find them, search for `defineSubContract`. Those that owners in other services implement are also listed as `subContracts` in `eslint.config.ts`, which is what lets the owners import them.

One service may implement the same sub-contract twice. The purchases do, with an authorizer for each: `create` is the user buying for themselves, and `createOnBehalf` the kiosk charging the owner of a student card.

A sub-contract whose name ends in `Internal` is no owner's to implement. It is an **internal sub-contract**, what only server code calls, see [Internal calls](#internal-calls).

## Sub-contracts within sub-contracts

A key of a sub-contract may hold an entry of another sub-contract, or another sub-contract whole, and each entry so held keeps its own sub-contract's mark, so what an owner implements there is taken where that sub-contract's own entry is: an article's `coverImage` is `cmsImageContract.update`, its `sections` are `articleSectionContract`, and a section's `cmsParagraph`, `cmsImage` and `cmsLink` are the cms sub-contracts' entries, which the cms parts' operations and forms take as they are, as `article.sections.cmsImage` is taken where `cmsImageContract.update` is. So an owner of articles implements the article and its sections at once, on one key, and an owner of a section outside any article, as the interest groups and the revue groups, implements `articleSectionContract` alone.

## Making a sub-operation

An entry whose result the UI of its sub-service reads says what its operation returns, in the types alone, as `returns: returns<string>()`. The sub-operation is made from its entry with `defineSubOperation(entry, { read, operation })`, and an operation that returns another shape than its entry says is a type error.

An operation that reads the filter of its owner's authorizer types its second argument, as `prismaWhereFilter: Prisma.EventWhereInput | undefined`, and an owner whose authorizer hands another filter, or none, is then a type error; one that reads none is handed none in its types, whatever the authorizer hands. It takes `transaction`; one that says `'OPENS'` has no `implement`, since an owner's operation may be called inside a transaction, and is called with `internalCall` alone, as `eventRegistrationOperations.internal.register`.

A body that finds its row through the owner, whose entry has no params of its own, says which of the owner's implementation params it reads, `defineSubOperation(entry, { read, implementationParams, operation })`, as `implementMailAddressOperations` makes `read`, and is handed them parsed: only an owner's entry whose schema is of that type implements it, and its `internalCall` takes no argument the compiler accepts, since it has no owner's params to hand it. A body that says none is handed none in its types.

## Implementing one entry

An owner implements the entry in its own contract with `subEntry.implement({ implementationParams?, authorizer })`, which adds its authorizer and, when it has them, its implementation params, and makes its operation from that entry with `subOperation.implement(ownerEntry, { authorizerData?, ownershipCheck, beforeRun?, afterRun? })`. `ownershipCheck` says whether the sub-resource belongs to the owning resource, such as whether the paragraph is the career page's special paragraph, and refuses the call when it does not: resource-to-resource integrity, not user permission. `beforeRun` holds further checks, which run after the authorizer and the ownership check and may throw.

`afterRun` holds what the owner does of its own once the body has run. It is handed what `beforeRun` is, and the body's result as its second argument, and runs on the same client. When it throws, the call fails, and what the body wrote is rolled back with the transaction the call runs in, where there is one. The result it is handed is the one the caller gets, so it must not change it. The compiler refuses it on an implementation of a sub-operation that says `read: true`, which a cache may answer without running it. The job ads count each press of an ad's apply link so, see [the link of the CMS](../cms.md#the-editors-of-an-image-and-a-link).

So the owner's operation runs its entry's authorizer, and `authorizerData` is required, refused and checked as for a plain operation, and is given the implementation params too. An entry implemented from another sub-entry, a plain entry and an implemented entry given to `defineOperation` are type errors. See `careers/team/contract.ts`.

## Implementing a whole sub-contract

An owner implements a whole sub-contract at once with `subContract.implement({ implementationParams?, authorizers })`, which gives a contract of the implemented entries, one authorizer for each and a type error until every entry has one, on a key of the owner's contract: `visibility: doubleLevelVisibilityContract.implement({ ... })` in `news/contract.ts`. The authorizers of a sub-contract it holds whole are grouped the same way, and so are its implemented entries: `authorizers: { update, ..., sections: { update, ..., cmsImage } }` gives `newsContract.article.sections.cmsImage`.

`defineCapabilities` takes the actions of such a key nested the same way, as `{ visibility: { updateRegularLevel: ... } }`, and gives the capabilities nested so.

The entries of such a key are marked with the owner's contract and the path of keys to them, so another owner's action there is refused as one of another contract is, also when the two groups are of the same type, and so is an action of an entry at another path whose schemas and authorizer are the same.

## What a sub-resource requires of every owner

What a sub-resource requires whoever owns it is in every implementer's authorizer, through a helper of the sub-service the implementer wraps its own authorizer with: linking an image into a cms image takes administrating the image's collection, so the authorizer of every implementer of `cmsImageContract.update` is `cmsImageAuth.updateAuthorizer(itsAuthorizer)`, a const in its contract, whose data is `linkedImageCollection` and the data its own authorizer still needs, such as the article categories' `{ visibility }`. Its operation is made with `implementCmsImageUpdate` in `cms/images/implement.ts`, which takes the data of its own authorizer and the ownership check, and reads the linked image's collection itself. A refusal there speaks of the cms image before the linked one.

An owner whose one authorizer decides all of an article, or of a section, implements it with `articleAuthorizers(itsAuthorizer)` from `cms/articles/auth.ts`, or `articleSectionAuthorizers(itsAuthorizer)` from `cms/articleSections/auth.ts`, which wrap the images' so.

A page or a submitter that decides it before an image is picked gives `noImagePicked` from `Cms/CmsImage/noImagePicked.ts`, `{ linkedImageCollection: null }`, beside the data its own authorizer needs, which is whether the user may edit the cms image at all, and the server checks the image linked.

## Internal calls

**`.internalCall({ params, data, ... })`** runs an operation from server code with no authorizer: a sub-operation with no ownership check either, and an owner's implementation of one still with its ownership check, `beforeRun` and `afterRun`. It takes no session and no `caller`. Use it only for calls from other operations or server code that has already authorized the user, or that nobody asks for, as the NextAuth callbacks, the workers, the Stripe webhook, the seeder and what a test sets up. Clients cannot make one: `makeAction` calls the operation itself.

A service's own writes and reads that only its server code calls are sub-operations too, grouped under `internal` in its operations object, next to the authorized operations at the top level, and made from the entries of its **internal sub-contract**: `defineSubContract('eventRegistrationsInternal', { … })` in its `contract.ts`, beside its own contract, named for the contract with `Internal`, or for its operations object where it has no contract. For example `eventRegistrationOperations.internal.register`, `dotOperations.internal.createInternal`, `eventQuotaOperations.internal.create` and `eventNotificationOperations.internal.createChannels`. A plain function that writes to the database is not used for this.

One that reads is remembered by no local cache, so a read that several operations of one render ask for is better a sub-operation, as `readEventAccess` in `events/access.ts`, the data of every authorizer of an event, and the owner matrices in `mail/owned.ts`, which stand on their own beside the operations that call them, `readEventAccess.internalCall({ prisma, params: { id } })`. Whatever such an operation is handed is a param or its data, parsed as any: an administrator's unregistering is `params: { ...params, asAdmin: true }`, and the event a dot is given for `data: { ...data, event: { id, name, reason } }`.

A factory that makes operations for each owner makes each from one entry, closing over what the owner gave: an entry of the sub-contract its owners implement, as `implementSpecialCmsImages` makes `internal.read` from `cmsImageContract.read` and `groupTypeOperations.readMembershipsOfUserOf(type)` a group type's read of a user's memberships from `groupTypeContract.readMembershipsOfUser`, of its service's internal sub-contract, as `implementSpecialCollection` makes its `internal.read` from `specialCollectionInternalContract.read`, or of a second internal sub-contract that holds what the factories make, as `notificationChannelOwnerInternal`, from whose `read` `implementSpecialNotificationChannel` makes `internal.read` for its owner's special channel.

A factory whose operation's params are the owner's implementation params makes the entry from them, as the visibility factories make `internal.readMatrix` and `internal.readDoubleLevelMatrix` from `visibilityOwnerInternalContract(implementationParams)`, a function of `visibility/contract.ts`: the sub-contracts it makes all have the one name, `visibilityOwnerInternal`, so only the type of their params tells them apart, and those of two owners whose params are of one type are not told apart at all, which holds as long as no owner implements an entry of them, as none does.

## A change that spans several services

A change that spans several services is one authorized operation that opens the transaction and calls each service's own operations in it, as `eventOperations.saveSetup` does for an event with its variants, quotas, administrators and ledger account. It does not write the other services' rows itself.

## Data is parsed again

A sub-operation parses the data it is given, also on an internal call. So one that takes what an authorized operation has already parsed has a data schema that changes nothing when run twice: no conversion such as kroner to øre, and no form value such as `'NULL'` or `''` standing for null. See `eventVariantInternalDataFieldSchemas` in `events/variants/schemas.ts`.

## Owning a CMS part

A service that owns a CMS image, paragraph or link creates it through that sub-service's `create.internalCall`, inside its own transaction when it creates the owning row, for example `productOperations.create`, and never by nesting the CMS row in the owner's Prisma write.

## Operations inside operations

An operation called inside another operation inherits its context through async local storage, which is the prisma client or transaction and nothing else. Pass `prisma: tx` explicitly to run one inside a transaction. See [The caches](caches.md) for what a render remembers.
