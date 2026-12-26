import type { PagingData } from '@/contexts/paging/MakePaging'
import type { ReactNode } from 'react'

/** The rows of a paging but those before its start page, which whoever mounts it has rendered on the server. */
export function drawRows<Data, Cursor, Details>(
    { state, startPage }: Pick<PagingData<Data, Cursor, number, Details>, 'state' | 'startPage'>,
    renderer: (data: Data, i: number) => ReactNode,
) {
    return state.data.map((row, i) => (i < startPage.pageSize * startPage.page ? null : renderer(row, i)))
}
