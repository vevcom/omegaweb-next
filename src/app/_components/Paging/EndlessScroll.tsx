'use client'
import { drawRows } from './drawRows'
import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import Button from '@/components/UI/Button'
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
    /** Loads on, also with the end out of view, until a row answers true or there are no more. */
    readUntil?: (data: Data) => boolean,
    wrapper?: (children: React.ReactNode) => React.ReactNode,
    loadingInfoClassName?: string,
    /**
     * Wraps the loading indicator that trails the rendered items. Callers that render rows
     * into a <tbody> must pass a wrapper producing a valid row, because the plain <span>
     * this defaults to is not allowed there: the HTML parser moves it out of the table while
     * parsing the server-rendered markup, and React then bails out of hydrating the whole table.
     */
    loadingInfoWrapper?: (loadingInfo: React.ReactNode) => React.ReactNode,
}

/** The rows of a paging, which loads the next page as its end is scrolled into view. */
export default function EndlessScroll<Data, Cursor, Details>({
    paging,
    loadingInfoClassName,
    renderer,
    readUntil,
    wrapper = children => <>{children}</>,
    loadingInfoWrapper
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

    const loadingStatus = loading ? (
        <i className="text-base-content">Laster inn flere...</i>
    ) : (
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
        <span ref={ref} className={`
            w-full py-2 relative block h-[40px] mt-[1em]
            [&_button]:w-auto [&_button]:m-0
            [&>*]:h-[40px] [&>*]:absolute [&>*]:top-0 [&>*]:left-0
            ${loadingInfoClassName ?? ''}
        `}>
            {/* The status is always rendered, since a screen reader only announces a change to one already there. */}
            <i role="status">
                {state.failed && <ActionErrorMessage failed={state.failed} />}
            </i>
            {!state.failed && loadingStatus}
        </span>
    )

    return (
        <>
            {wrapper(renderedPageData)}
            {loadingInfoWrapper ? loadingInfoWrapper(loadingInfo) : loadingInfo}
        </>
    )
}
