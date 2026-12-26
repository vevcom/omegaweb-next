import Empty from './Empty'
import EndlessScroll from './EndlessScroll'
import LoadMore from './LoadMore'
import { useDetails, useRefetch, useRows } from './hooks'
import { PagingProvider } from '@/contexts/paging/MakePaging'

/**
 * The UI of a declared paging, each part of which takes the paging, made and bound with `PagingContext`.
 * `Paging.Provider` mounts a paging with nothing left to bind and holds its pages. The other parts and the hooks stand
 * inside it, take the paging as it is declared, bound or not where it is mounted, and are the one way to its pages.
 *
 * `Paging.EndlessScroll` and `Paging.LoadMore` show the rows and load the next page, the first as its end is scrolled
 * into view and the second on a button. `Paging.Empty` shows its children when nothing was found. `Paging.useDetails`
 * is for a filter, `Paging.useRefetch` for what reads the list anew, and `Paging.useRows` for what is read beside the rows.
 *
 * This file is no client file, since a server component cannot read `Paging.Provider` off a reference to one.
 */
export const Paging = {
    Provider: PagingProvider,
    EndlessScroll,
    LoadMore,
    Empty,
    useDetails,
    useRefetch,
    useRows,
}
