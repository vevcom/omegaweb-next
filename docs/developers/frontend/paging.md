# Paging

A list that is read a page at a time is a paging, declared with `PagingContext` from `@/contexts/paging/PagingContext`, as a form is with `Submitter`: once at the top of a `'use client'` file in `src/contexts/paging/` with `PagingContext.fromCapability`, bound with `PagingContext.bind` where its authorizer needs data. It is mounted with `Paging.Provider`, of `Paging` from `@/components/Paging/Paging`, which is the UI alone, as `Form` is a form's: the provider, and the parts and hooks that show what it holds, each given the paging itself, `paging={FooPaging}`. A service gives the client capability of its page read, whose params are `readPageInputSchemaObject(cursor, details)` and nothing else, as `src/contexts/paging/OmegaquotesPaging.tsx` does:

```typescript
export const FooPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(fooClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
```

```tsx
<Paging.Provider
    paging={PagingContext.bind(FooPaging, { authorizerData: { groupId } })}
    startPage={{ pageSize, page: 1 }}
    details={undefined}
    serverRenderedData={foos}
>
    <FooList />
</Paging.Provider>

// FooList.tsx, a client file, since a server component cannot hand a function to a part
<Paging.EndlessScroll paging={FooPaging} renderer={foo => <FooCard key={foo.id} foo={foo} />} />
```

- `PagingContext.bind` gives the paging its authorizer data, and a server component may call it too. A paging whose authorizer needs no data is mounted as it is, `paging={FooPaging}`, and one with data still to bind is refused by the compiler, which says so. A paging bound anew at each render with equal data reads nothing anew.
- The provider reads each page with `useAction`, so it decides the authorizer as a submitter does. It asks for no page while the session loads, nor for one the authorizer refuses, whose refusal is then the paging's `state.failed`, as the server's would be. `state.failed` is the failed return of the page that was not read, or `null`, and `Paging.EndlessScroll` and `Paging.LoadMore` show it. After one no more is loaded until the list starts over, which clears it. The rows, the cursor and the details are typed from the capability.
- The page reads the first page through the server capability of the same read and gives it as `serverRenderedData`, with `startPage` and `details`. A page that renders those rows itself, on the server, says so with `startPage`'s `page: 1`, and the parts then leave them out.
- **A list read with [Prisma 8](../database/prisma-8.md) has another cursor** than the `id` above: all the values its last row was sorted by, the last of them unique, which `getCursor` takes from that row. The operation writes the order in `orderBy([…])`, then `.with(sorted => page.cursor && sorted.cursor(page.cursor))` and `.limit(page.pageSize)`, as `omegaquoteOperations.readPage` does. The next page is the rows after those values, so the list goes on also when that row has been deleted. A list sorted by a field of a relation is not taken by `cursor`, so its operation writes what comes after the last row in a `where`, as `newsOperations.readOldPage` does. A change of the order changes the cursor, and a tab from before it must load its page again.
- **`Paging.EndlessScroll`** draws the rows with `renderer` and loads the next page as its end is scrolled into view. `wrapper` is the element around the rows, such as a table, and `loadingInfoWrapper` that around what trails them, which in a `<tbody>` must be a row. **`Paging.LoadMore`** draws them the same way and loads the next page on a button and never by scrolling, for a list with more of the page below it, as `CompanyEarlierEvents` does. Its mount gives the first page, and one that is not full is all there is. **`Paging.Empty`** shows its children once all is loaded and nothing was found, as "Ingen treff" of a search in `RegistrationsList`.
- **`Paging.useDetails(FooPaging)`** gives a filter `{ details, setDetails }`, and the list starts over when `setDetails` is given another object, also one of the same values. **`Paging.useRefetch(FooPaging)`** gives what starts the list over and reads it anew, as `UnarchiveUserForm` does in a `Step` after its save.
- The parts take the paging as it is declared, also where its mount binds it, and their rows, cursor and details are its own. A part throws outside the provider of its paging. They are the one way to what the provider holds: a paging keeps its context, as its provider, under a symbol `MakePaging.tsx` does not export, and ESLint refuses `usePagingData`, which opens it, and the files of `Paging/` but `Paging` outside that folder. What a list needs and no part gives is added there as a part or a hook, for every list.
- A list whose reader is picked where it is mounted, among capabilities of its own or from a caller that hands one, gives no capability and names its rows, cursor and details: `PagingContext.fromReader<Foo, FooCursor, FooDetails>({ getCursor })`. Its mount gives `reader` beside `paging`, a `PagingReader`: `{ sessionLoading, read }`, with `read` a page read through `run` of a `useAction`. The provider reads by those two parts, so a reader made anew at each render reads nothing anew, and the list starts over when `read` is another function, as when the reader of another capability is picked. So `read` is kept the same between renders with a `useCallback` around `run`: one written inline starts the list over at every render of its caller. `UserPaging` is one: `UserList` reads its pages through `useAction` of `readPage`, `readUnarchivedPage` or `readArchivedPage`, as its partition picks, or through the `UserPageReader` its caller hands it, such as a chat space's `readAddableUsers`.
