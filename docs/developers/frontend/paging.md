# Paging

A list that loads more as it is scrolled is a paging, declared once at the top of a `'use client'` file in `src/contexts/paging/` with `Paging.fromCapability`, bound with `Paging.bind` where its authorizer needs data, mounted with `Paging.Provider`, and read with `useContext(FooPaging.Context)`. A service gives the client capability of its page read, whose params are `readPageInputSchemaObject(cursor, details)` and nothing else, as `src/contexts/paging/OmegaquotesPaging.tsx` does:

```typescript
export const FooPaging = Paging.fromCapability({
    capability: ClientCapabilities.under(fooClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
```

```tsx
<Paging.Provider
    paging={Paging.bind(FooPaging, { authorizerData: { groupId } })}
    startPage={{ pageSize, page: 1 }}
    details={undefined}
    serverRenderedData={foos}
>
```

- `Paging.bind` gives the paging its authorizer data, and a server component may call it too. A paging whose authorizer needs no data is mounted as it is, `paging={FooPaging}`, and one with data still to bind is refused by the compiler, which says so. A paging bound anew at each render with equal data reads nothing anew.
- The provider reads each page with `useAction`, so it decides the authorizer as a submitter does. It asks for no page while the session loads, nor for one the authorizer refuses, whose refusal is then the paging's `state.failed`, as the server's would be. `state.failed` is the failed return of the page that was not read, or `null`, and `EndlessScroll` shows it. After one no more is loaded until the list starts over, which clears it. The rows, the cursor and the details are typed from the capability.
- The page reads the first page through the server capability of the same read and gives it as `serverRenderedData`, with `startPage` and `details`. A client component reads the pages with `EndlessScroll`, given `pagingContext={FooPaging.Context}`, and changes the details with `setDetails` of the context.
- A list whose reader is picked where it is mounted, among capabilities of its own or from a caller that hands one, gives no capability and names its rows, cursor and details: `Paging.fromReader<Foo, FooCursor, FooDetails>({ getCursor })`. Its mount gives `reader` beside `paging`, a `PagingReader`: `{ sessionLoading, read }`, with `read` a page read through `run` of a `useAction`. The provider reads by those two parts, so a reader made anew at each render reads nothing anew, and the list starts over when `read` is another function, as when the reader of another capability is picked. So `read` is kept the same between renders with a `useCallback` around `run`: one written inline starts the list over at every render of its caller. `UserPaging` is one: `UserList` reads its pages through `useAction` of `readPage`, `readUnarchivedPage` or `readArchivedPage`, as its partition picks, or through the `UserPageReader` its caller hands it, such as a chat space's `readAddableUsers`.
