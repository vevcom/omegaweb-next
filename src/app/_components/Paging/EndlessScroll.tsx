'use client'
import { drawRows } from './drawRows'
import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import Button from '@/components/UI/Button'
import EmptyText from '@/components/UI/EmptyText'
import { usePagingData } from '@/contexts/paging/MakePaging'
import React, {
    useEffect,
    useMemo,
    useCallback,
    useState,
} from 'react'
import { useInView } from 'react-intersection-observer'
import type { ReadablePaging } from '@/contexts/paging/MakePaging'

type PropTypes<Data, Cursor, Details> = {
    paging: ReadablePaging<Data, Cursor, Details>,
    renderer: (data: Data, i: number) => React.ReactNode,
    /** What the list says when all of it is loaded and it has no rows. */
    emptyText?: string,
    /** Loads on, also with the end out of view, until a row answers true or there are no more. */
    readUntil?: (data: Data) => boolean,
    wrapper?: (children: React.ReactNode) => React.ReactNode,
    loadingInfoClassName?: string,
    /**
     * How many columns the table has whose <tbody> this is in. What trails the rows is then a row too, because
     * a plain <div> is not allowed there: the HTML parser moves it out of the table while parsing the
     * server-rendered markup, and React then bails out of hydrating the whole table.
     */
    columns?: number,
}

/** The rows of a paging, which loads the next page as its end is scrolled into view. */
export default function EndlessScroll<Data, Cursor, Details>({
    paging,
    loadingInfoClassName,
    renderer,
    emptyText = 'Ingenting å vise.',
    readUntil,
    wrapper = children => <>{children}</>,
    columns,
}: PropTypes<Data, Cursor, Details>) {
    const { loading, state, loadMore, startPage } = usePagingData(paging)

    const [ref, inView] = useInView({
        threshold: 0,
    })

    const seeking = readUntil !== undefined && !state.data.some(readUntil)

    const loadMoreCallback = useCallback(async () => {
        if (!inView && !seeking) return
        await loadMore()
    }, [loadMore, inView, seeking])

    useEffect(() => {
        void loadMoreCallback()
    }, [inView, loadMoreCallback])


    const renderedPageData = useMemo(
        () => drawRows({ state, startPage }, renderer),
        [state, startPage, renderer],
    )

    // The button is held back half a second after each page, so it does not flicker while allLoaded settles.
    const [buttonReadyFor, setButtonReadyFor] = useState<typeof state | null>(null)

    useEffect(() => {
        if (state.allLoaded) return undefined
        const timer = setTimeout(() => setButtonReadyFor(state), 500)
        return () => clearTimeout(timer)
    }, [state])

    const showButton = !state.allLoaded && buttonReadyFor === state

    const isEmpty = !loading && !state.failed && state.allLoaded && state.data.length === 0

    const loadedStatus = isEmpty ? <EmptyText>{emptyText}</EmptyText> : (
        <>
            <i className="text-base-content" style={{ opacity: showButton ? 0 : 1 }}>
                Ingen flere å laste inn
            </i>
            <Button type="button" style={{ opacity: showButton ? 1 : 0 }} onClick={loadMoreCallback}>
                Last inn flere
            </Button>
        </>
    )

    const loadingInfo = (
        <div ref={ref} className={isEmpty ? 'col-span-full w-full' : `
            w-full py-2 relative block h-[40px] mt-[1em]
            [&_button]:w-auto [&_button]:m-0
            [&>*]:h-[40px] [&>*]:absolute [&>*]:top-0 [&>*]:left-0
            ${loadingInfoClassName ?? ''}
        `}>
            {/* The status is always rendered, since a screen reader only announces a change to one already there. */}
            <i role="status">
                {state.failed && <ActionErrorMessage failed={state.failed} />}
            </i>
            {!state.failed && (loading ? <i className="text-base-content">Laster inn flere...</i> : loadedStatus)}
        </div>
    )

    return (
        <>
            {wrapper(renderedPageData)}
            {columns === undefined ? loadingInfo : <tr>
                <td colSpan={columns} className={isEmpty ? 'p-0!' : ''}>{loadingInfo}</td>
            </tr>}
        </>
    )
}
