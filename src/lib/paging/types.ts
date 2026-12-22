import type { ActionError } from '@/services/actionTypes'

export type Page<PageSize extends number, Cursor> = {
    readonly pageSize: PageSize,
} &
({
    page: number,
    cursor: Cursor
} | {
    page: 0,
    cursor: null
})

export type PagingState<Data, Cursor, PageSize extends number> = {
    page: Page<PageSize, Cursor>,
    data: Data[],
    allLoaded: boolean,
    /** The read of a page that failed, after which no more is loaded until the list starts over. */
    failed: ActionError | null,
}

export type ReadPageInput<PageSize extends number, Cursor, InputDetails = undefined> = {
    page: Page<PageSize, Cursor>,
    details: InputDetails,
}
