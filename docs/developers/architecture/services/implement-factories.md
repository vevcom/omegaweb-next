# Implement factories

**`implement…` factories** turn a whole sub-service into what one owner needs, where implementing its sub-operations one by one would repeat the same authorizer and ownership check. A factory of a sub-contract's operations or of its forms takes the owner's implementation of that sub-contract, `fooContract.article` or `fooCapabilities.article`, never the owner's contract or capabilities whole, so it knows no key of the owner's.

Most return the same shape: the authorized operations at the top level, ready for `makeAction` or a page, and under `internal` the sub-operations the owner's own server code calls with `.internalCall`. An owner creates, reads and destroys its sub-resources through `internal`, for example `visibility.internal.create`, `article.internal.create` and `flairImageCollection.internal.uploadImage`, and not through the sub-service's operations directly.

## The factories

Search `src/services/` for `export function implement` to find them. The comment above each says which implementation it takes, what else it is given and what it gives back. The news make the operations of their visibility so, in `news/operations.ts`:

```ts
const visibility = implementDoubleLevelVisibilityOperations(newsContract.visibility, { readDoubleLevel })
```

The factory reads both levels with `readDoubleLevel` and gives them to the authorizers itself, so the owner says once how its visibility is found and nothing else.

The owner hangs the result on a key named for the sub-resource, such as `visibility`, `article` or `articleSection`, and gives its implementation params as a pick of its field objects in its `contract.ts`.

Some give another shape, since their owner has no use for the rest:

- The group type factories in `groups/implementGroupType.ts` and `implementAccountFlows` give authorized operations only, and so does `implementImageCollectionOperations`, since the owner writes its collection rows itself.
- `implementNotificationChannelsForPurpose` gives its operations under `internal` alone, with `ownsChannel`, the ownership check for those the owner lets users do. See `notifications/channels/manual/operations.ts`.
- `implementSystemMail` in `mail/send/implement.ts` gives `send` and `sendOrLog` at the top level, though they are for server code alone, since no user sends a system mail. See [System mail](../../production/mail.md#system-mail).
- `implementSearchOperation` and `implementSearchAll` in `search/implement.ts` give one operation each, the first as a function of the config of the site it searches for. The second is a forward, which enters each category's search and leaves out a category that refuses.

  A category declares an option when a user may switch something on in its search, as the events do for their archive: a name with the texts the search window shows, in a file the browser may import, `eventSearchOptions` in `events/searchOptions.ts`. The service gives the declaration to `implementSearchOperation` as `options` and types the args of `find` with it, `SearchFindArgs<…, typeof eventSearchOptions>`, which then reads `options.includeArchive`, a boolean. The category's entry in `searchCategories`, in `search/constants.ts`, gets the same declaration, and the window draws a box for each option of the categories in view. `searchAll` takes the names switched on under their category, `categoryOptions: { events: ['includeArchive'] }`, refuses one the category does not declare and hands each category its own, so two categories may use the same name.
- `implementStore` gives plain functions and a worker, since nothing of a store is called by a user. See [The store](../store.md).

The factories of the special things are under [Special things](special-things.md).
