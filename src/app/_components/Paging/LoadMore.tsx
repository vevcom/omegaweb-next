'use client'
import { drawRows } from './drawRows'
import { standsOnRetry } from './standsOnRetry'
import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import Button from '@/components/UI/Button'
import { usePagingData } from '@/contexts/paging/MakePaging'
import type { ReadablePaging } from '@/contexts/paging/MakePaging'
import type { ReactNode } from 'react'

type PropTypes<Data, Cursor, Details> = {
    paging: ReadablePaging<Data, Cursor, Details>,
    renderer: (data: Data, i: number) => ReactNode,
    wrapper?: (children: ReactNode) => ReactNode,
}

/**
 * The rows of a paging and a button that loads the next page, never by scrolling, for a list with more of the page
 * below it. The mount gives the first page, and one that is not full is all there is. The button also reads a page
 * that failed again, where that can help.
 */
export default function LoadMore<Data, Cursor, Details>({
    paging,
    renderer,
    wrapper = children => children,
}: PropTypes<Data, Cursor, Details>) {
    const { state, loading, loadMore, retry, serverRenderedData, startPage } = usePagingData(paging)
    const mayHaveMore = state.failed
        ? !standsOnRetry(state.failed)
        : !state.allLoaded && serverRenderedData.length === startPage.pageSize

    return <>
        {wrapper(drawRows({ state, startPage }, renderer))}
        {state.failed && <p role="alert" className="m-0"><ActionErrorMessage failed={state.failed} /></p>}
        {mayHaveMore && (
            <Button
                type="button"
                // Not disabled, which would take the focus from one who pressed it by keyboard. A press while a page is
                // loaded loads nothing.
                className="
                    self-start
                    aria-disabled:bg-base-300 aria-disabled:text-base-content/80
                "
                aria-disabled={loading}
                onClick={() => void (state.failed ? retry() : loadMore())}
            >
                Last inn flere
            </Button>
        )}
    </>
}
