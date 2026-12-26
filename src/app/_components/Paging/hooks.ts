'use client'
import { usePagingData } from '@/contexts/paging/MakePaging'
import type { ReadablePaging } from '@/contexts/paging/MakePaging'

/** The details a paging is read with, and what sets them, which starts the list over when they are another object. */
export function useDetails<Data, Cursor, Details>(paging: ReadablePaging<Data, Cursor, Details>) {
    const { details, setDetails } = usePagingData(paging)
    return { details, setDetails }
}

/**
 * The rows of a paging loaded so far, the same list until more are loaded, for what reads beside the rows, such as their
 * statistics, and not for showing them, which the parts do.
 */
export function useRows<Data, Cursor, Details>(paging: ReadablePaging<Data, Cursor, Details>): readonly Data[] {
    return usePagingData(paging).state.data
}

/** What starts the list over from what its mount was given and reads the page after that. */
export function useRefetch<Data, Cursor, Details>(paging: ReadablePaging<Data, Cursor, Details>) {
    return usePagingData(paging).refetch
}
