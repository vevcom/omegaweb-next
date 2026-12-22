import { pagingFromCapability, pagingFromReader } from './DeclaredPaging'
import MountedPaging from './MountedPaging'
import type { BoundPaging, CapabilityPaging } from './DeclaredPaging'

/**
 * A list that loads more as it is scrolled, declared once, at the top of a `'use client'` file, as a submitter is:
 *
 * ```
 * export const ItemPaging = Paging.fromCapability({
 *     capability: ClientCapabilities.under(itemClientCapabilities, 'readPage'),
 *     getCursor: ({ lastElement }) => ({ id: lastElement.id }),
 * })
 * ```
 *
 * `Paging.Provider` mounts it and holds its pages, which are read with `useContext(ItemPaging.Context)`. A paging whose
 * authorizer needs data is mounted bound, as `Paging.bind(ItemPaging, { authorizerData })`, since only where it is
 * mounted is that data known. `bind` reads nothing of the paging, so a server component may bind a reference to an
 * export of a client file. This file is no client file, since a server component cannot read `Paging.Provider` off a
 * reference to one.
 *
 * The rows, the cursor and the details are those of the capability. `getCursor` is given the last element fetched and
 * the number fetched. When nothing is fetched it is not called and the cursor is unchanged.
 *
 * `Paging.fromReader` declares a list whose reader is picked where it is mounted, among capabilities or from a caller.
 * It names its rows, cursor and details, and its mount gives `reader` beside `paging`, a `PagingReader`.
 */
export const Paging = {
    fromCapability: pagingFromCapability,
    fromReader: pagingFromReader,
    bind,
    Provider: MountedPaging,
}

/** Binds the authorizer data of a paging whose authorizer needs it. Equal data bound anew at a render reads nothing anew. */
function bind<Data, Cursor, Details, AuthorizerData>(
    paging: CapabilityPaging<Data, Cursor, Details, { authorizerData: AuthorizerData }>,
    { authorizerData }: { authorizerData: NoInfer<AuthorizerData> },
): BoundPaging<Data, Cursor, Details, AuthorizerData> {
    return { paging, authorizerData }
}
