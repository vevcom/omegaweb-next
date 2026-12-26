'use client'
import { usePagingData } from '@/contexts/paging/MakePaging'
import type { ReadablePaging } from '@/contexts/paging/MakePaging'
import type { ReactNode } from 'react'

type PropTypes<Data, Cursor, Details> = {
    paging: ReadablePaging<Data, Cursor, Details>,
    children: ReactNode,
}

/** Its children, once all of the paging is loaded and it has no rows. */
export default function Empty<Data, Cursor, Details>({ paging, children }: PropTypes<Data, Cursor, Details>) {
    const { state } = usePagingData(paging)
    return state.allLoaded && state.data.length === 0 ? children : null
}
