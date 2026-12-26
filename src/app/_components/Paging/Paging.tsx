import { PagingProvider } from '@/contexts/paging/MakePaging'

/**
 * The UI of a declared paging, which is made and bound with `PagingContext`. `Paging.Provider` mounts a paging with
 * nothing left to bind and holds its pages, which are read with `useContext(ItemPaging.Context)`. This file is no
 * client file, since a server component cannot read `Paging.Provider` off a reference to one.
 */
export const Paging = {
    Provider: PagingProvider,
}
