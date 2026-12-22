'use client'

import { pagingStateAfterFetch } from '@/lib/paging/pagingStateAfterFetch'
import { createActionError } from '@/services/actionError'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import React, { createContext, useState, useEffect, useCallback, useEffectEvent, useMemo, useRef } from 'react'
import type { ActionReturn } from '@/services/actionTypes'
import type { ReadPageInput, Page, PagingState } from '@/lib/paging/types'
import type { Context as ReactContextType } from 'react'

export type PagingData<Data, Cursor, PageSize extends number, FetcherDetails> = {
    state: PagingState<Data, Cursor, PageSize>,
    loadMore: () => Promise<Data[]>,
    refetch: () => Promise<Data[]>,
    setDetails: (details: FetcherDetails, withFetch?: boolean) => void,
    serverRenderedData: Data[],
    startPage: Omit<Page<PageSize, Cursor>, 'cursor'>,
    loading: boolean,
    details: FetcherDetails,
}

export type PagingContext<Data, Cursor, PageSize extends number, FetcherDetails> =
    ReactContextType<PagingData<Data, Cursor, PageSize, FetcherDetails> | null>

export type PagingProviderProps<Data, Cursor, PageSize extends number, FetcherDetails> = {
    startPage: Omit<Page<PageSize, Cursor>, 'cursor'>,
    children: React.ReactNode,
    details: FetcherDetails,
    serverRenderedData: Data[],
}

/**
 * The client capability of a read of one page: it takes the paging and nothing else, and gives the rows.
 * The cursor is what its schema takes besides the `null` of the first page.
 */
type PagingCapability<Data, Cursor, Details, Unbound> =
    ClientCapabilities.OfPlain<PagingParams<Cursor, Details>, never, Data[], Unbound>

type PagingParams<Cursor, Details> = { paging: { page: Page<number, NonNullable<Cursor>> } & DetailsPart<Details> }

/** Details a schema takes as `undefined` it may leave out, as zod does with such a key. */
type DetailsPart<Details> = [undefined] extends [Details] ? { details?: Details } : { details: Details }

/**
 * Generates a paging context and the provider that holds its pages, bound at the top of a
 * `'use client'` file, as a submitter is:
 *
 * ```
 * export const [ItemPagingContext, ItemPagingProvider] = generatePaging({
 *     capability: ClientCapabilities.under(itemClientCapabilities, 'readPage'),
 *     getCursor: ({ lastElement }) => ({ id: lastElement.id }),
 * })
 * ```
 *
 * The provider reads each page through the capability with `useAction`, so the authorizer is decided for
 * the session as a submitter decides it. It takes `authorizerData` when the authorizer needs data, and
 * binds it, since only where it is mounted is that data known. While the
 * session loads no page is asked for. Once it has loaded, a page the authorizer refuses is not asked for
 * either, and the refusal is the pager's error, as the server's was. The rows, the cursor and the
 * details are those of the capability.
 *
 * `getCursor` is given the last element fetched and the number fetched. When nothing is fetched it
 * is not called and the cursor is unchanged.
 *
 * A list whose reader is picked where it is mounted, among capabilities or from a caller, gives no
 * capability, and names its rows, cursor and details. Its provider is handed `reader`, a
 * `{ sessionLoading, read }` made from what `useAction` gives. It is read by its two parts, so a
 * reader made anew at each render reads nothing anew, and the list starts over when `read` is
 * another function, as when the reader of another capability is picked. So `read` is one that stays
 * the same between renders, a `useCallback` around `run`: one written inline starts the list over at
 * every render of its caller.
 */
export function generatePaging<Data, Cursor, Details, Unbound extends { params: unknown }>(config: {
    capability: PagingCapability<Data, Cursor, Details, Unbound>,
    getCursor: CursorGetter<Data, NonNullable<Cursor>>,
}): Paging<Data, NonNullable<Cursor>, number, Details, Omit<Unbound, 'params'>>
export function generatePaging<Data, Cursor, Details>(config: {
    getCursor: CursorGetter<Data, Cursor>,
}): Paging<Data, Cursor, number, Details, { reader: PagingReader<Data, Cursor, Details> }>
export function generatePaging<Data, Cursor, Details, AuthorizerData>(
    config:
        | {
            capability: PagingCapability<Data, Cursor, Details, {
                params: PagingParams<Cursor, Details>,
                authorizerData: AuthorizerData,
            }>,
            getCursor: CursorGetter<Data, NonNullable<Cursor>>,
        }
        | { capability?: undefined, getCursor: CursorGetter<Data, NonNullable<Cursor>> },
) {
    if (config.capability === undefined) return pagingOf(useGivenReader, config.getCursor)
    const { capability } = config
    function useCapabilityReader(
        { authorizerData }: { authorizerData: AuthorizerData }
    ): Reader<Data, NonNullable<Cursor>, number, Details> {
        const { sessionLoading, run } = useAction(ClientCapabilities.bind(capability, { authorizerData }))
        const read = useCallback(
            (paging: ReadPageInput<number, NonNullable<Cursor>, Details>) => run({ params: { paging } }),
            [run],
        )
        return useMemo(() => ({ sessionLoading, read }), [sessionLoading, read])
    }
    return pagingOf(useCapabilityReader, config.getCursor)

    /** The reader the provider is handed, the same while its parts are. A new `read` starts the list over. */
    function useGivenReader(
        { reader }: { reader: PagingReader<Data, NonNullable<Cursor>, Details> },
        startOver: () => void,
    ): PagingReader<Data, NonNullable<Cursor>, Details> {
        const { sessionLoading, read } = reader
        const readOfState = useRef(read)
        useEffect(() => {
            if (readOfState.current === read) return
            readOfState.current = read
            startOver()
        }, [read, startOver])
        return useMemo(() => ({ sessionLoading, read }), [sessionLoading, read])
    }
}

type CursorGetter<Data, Cursor> = ({ lastElement, fetchedCount }: { lastElement: Data, fetchedCount: number }) => Cursor

type Paging<Data, Cursor, PageSize extends number, Details, ReaderInput> = readonly [
    PagingContext<Data, Cursor, PageSize, Details>,
    (props: PagingProviderProps<Data, Cursor, PageSize, Details> & ReaderInput) => React.JSX.Element,
]

/** How the provider reads a page, and whether the session it reads for is still loading. */
type Reader<Data, Cursor, PageSize extends number, Details> = {
    sessionLoading: boolean,
    read: (paging: ReadPageInput<PageSize, Cursor, Details>) => Promise<ActionReturn<Data[]>>,
}

/** The reader a provider of a paging given no capability is handed. */
export type PagingReader<Data, Cursor, Details> = Reader<Data, Cursor, number, Details>

/**
 * The context and the provider, given a hook the provider calls for its reader with its props and
 * what starts the list over.
 */
function pagingOf<Data, Cursor, PageSize extends number, Details, ReaderInput>(
    useReader: (input: ReaderInput, startOver: () => void) => Reader<Data, Cursor, PageSize, Details>,
    getCursor: CursorGetter<Data, Cursor>,
): Paging<Data, Cursor, PageSize, Details, ReaderInput> {
    const getCursorAfterFetch = (data: Data[]) => {
        if (!data.length) return null
        return getCursor({ lastElement: data[data.length - 1], fetchedCount: data.length })
    }

    const Context = createContext<PagingData<Data, Cursor, PageSize, Details> | null>(null)

    function Provider(props: PagingProviderProps<Data, Cursor, PageSize, Details> & ReaderInput) {
        const {
            serverRenderedData,
            startPage,
            children,
            details: startDetails,
        } = props

        const generateStartState = useCallback((): PagingState<Data, Cursor, PageSize> => {
            const cursor = getCursorAfterFetch(serverRenderedData)
            const page: Page<PageSize, Cursor> = cursor ? {
                ...startPage,
                cursor,
            } : {
                ...startPage,
                page: 0,
                cursor: null,
            }
            return {
                data: serverRenderedData,
                page,
                allLoaded: false,
                errorCode: null,
            }
        }, [serverRenderedData, startPage])

        const [state, setState] = useState<PagingState<Data, Cursor, PageSize>>(generateStartState())
        const [details, setDetails] = useState<Details>(startDetails)
        const [loading, setLoading] = useState<boolean>(false)
        const detailsOfState = useRef(details)
        // Bumped by every reset, so a page asked for before a reset is dropped when it arrives.
        const resetCount = useRef(0)

        const resetState = useCallback(() => {
            resetCount.current += 1
            const startState = generateStartState()
            setState(startState)
            setLoading(false)
            return startState
        }, [generateStartState])
        const reader = useReader(props, resetState)

        const handleDetailsChange = useEffectEvent(resetState)

        useEffect(() => {
            if (detailsOfState.current === details) return
            detailsOfState.current = details
            handleDetailsChange()
        }, [details])

        useEffect(() => {
            setDetails(startDetails)
        }, [startDetails])

        const fetchPageAfter = useCallback(async (fromState: PagingState<Data, Cursor, PageSize>) => {
            if (reader.sessionLoading) return []
            const resetCountAtRequest = resetCount.current
            setLoading(true)
            const result = await reader.read({
                details,
                page: fromState.page,
            }).catch(() => createActionError('UNKNOWN ERROR'))
            if (resetCountAtRequest !== resetCount.current) return []
            setLoading(false)
            setState(prevState => pagingStateAfterFetch(prevState, result, getCursorAfterFetch))
            return result.success ? result.data : []
        }, [details, reader])

        const loadMore = useCallback(async () => {
            if (state.allLoaded || state.errorCode || loading) return []
            return await fetchPageAfter(state)
        }, [state, loading, fetchPageAfter])

        const refetch = useCallback(
            async () => await fetchPageAfter(resetState()),
            [fetchPageAfter, resetState]
        )

        return (
            <Context.Provider value={{
                state,
                loadMore,
                refetch,
                serverRenderedData,
                startPage,
                setDetails,
                loading,
                details,
            }}>
                {children}
            </Context.Provider>
        )
    }

    return [Context, Provider]
}
