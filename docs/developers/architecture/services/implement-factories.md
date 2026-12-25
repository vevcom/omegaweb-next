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
- `implementSearchOperation` and `implementSearchAll` in `search/implement.ts` give one operation each, the first as a function of the config of the site it searches for. The second is a forward, which enters each category's search and leaves out a category that refuses.
- `implementStore` gives plain functions and a worker, since nothing of a store is called by a user. See [The store](../store.md).

The factories of the special things are under [Special things](special-things.md).
