'use client'

import { pagingStateAfterFetch } from '@/lib/paging/pagingStateAfterFetch'
import { createActionError } from '@/services/actionError'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import React, { createContext, useContext, useState, useEffect, useCallback, useEffectEvent, useMemo, useRef } from 'react'
import type {
    Acting,
    Bound,
    Carrying,
    Invariant,
    NothingUnbound,
    PlainEntry,
    StillToBind,
} from '@/lib/capabilities/boundTypes'
import type { ActionReturn } from '@/services/actionTypes'
import type { ReadPageInput, Page, PagingState } from '@/lib/paging/types'
import type { Context as ReactContextType } from 'react'

/** Where a paging holds its provider. It is not exported, so `Paging.Provider` is the one way to mount a paging. */
const provider = Symbol('the provider of a paging')

/** Where a paging holds its context. It is not exported either, so the parts of `Paging` are the one way to its pages. */
const context = Symbol('the context of a paging')

export type PagingData<Data, Cursor, PageSize extends number, FetcherDetails> = {
    state: PagingState<Data, Cursor, PageSize>,
    loadMore: () => Promise<Data[]>,
    /** Reads the page that failed again, after the rows there are. */
    retry: () => Promise<Data[]>,
    refetch: () => Promise<Data[]>,
    setDetails: (details: FetcherDetails) => void,
    serverRenderedData: Data[],
    startPage: Omit<Page<PageSize, Cursor>, 'cursor'>,
    loading: boolean,
    details: FetcherDetails,
}

/** A paging as the parts of `Paging` take it: any declared one, whatever its mount gives and binds. */
export type ReadablePaging<Data, Cursor, Details> = {
    readonly [context]: ReactContextType<PagingData<Data, Cursor, number, Details> | null>,
}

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
    Bound<PlainEntry<PagingParams<Cursor, Details>, never, Data[]>, Unbound, Acting>

type PagingParams<Cursor, Details> = { paging: { page: Page<number, NonNullable<Cursor>> } & DetailsPart<Details> }

/** Details a schema takes as `undefined` it may leave out, as zod does with such a key. */
type DetailsPart<Details> = [undefined] extends [Details] ? { details?: Details } : { details: Details }

/**
 * `PagingContext.fromCapability`. The provider reads each page through the capability with `useAction`, so the
 * authorizer is decided for the session as a submitter decides it. While the session loads no page is asked for. Once
 * it has loaded, a page the authorizer refuses is not asked for either, and the refusal is the pager's error, as the
 * server's was.
 */
export function pagingFromCapability<Data, Cursor, Details, Unbound extends { params: unknown }>(config: {
    capability: PagingCapability<Data, Cursor, Details, Unbound>,
    getCursor: CursorGetter<Data, NonNullable<Cursor>>,
}): CapabilityPaging<Data, NonNullable<Cursor>, Details, Omit<Unbound, 'params'>>
export function pagingFromCapability<Data, Cursor, Details, AuthorizerData>({ capability, getCursor }: {
    capability: PagingCapability<Data, Cursor, Details, {
        params: PagingParams<Cursor, Details>,
        authorizerData: AuthorizerData,
    }>,
    getCursor: CursorGetter<Data, NonNullable<Cursor>>,
}) {
    return pagingOf(useCapabilityReader, getCursor)

    function useCapabilityReader(
        { authorizerData }: { authorizerData: AuthorizerData }
    ): PagingReader<Data, NonNullable<Cursor>, Details> {
        const { sessionLoading, run } = useAction(ClientCapabilities.bind(capability, { authorizerData }))
        const read = useCallback(
            (paging: ReadPageInput<number, NonNullable<Cursor>, Details>) => run({ params: { paging } }),
            [run],
        )
        return useMemo(() => ({ sessionLoading, read }), [sessionLoading, read])
    }
}

/**
 * `PagingContext.fromReader`. The reader its mount is given, `{ sessionLoading, read }` made from what `useAction`
 * gives, is read by its two parts, so a reader made anew at each render reads nothing anew, and the list starts over
 * when `read` is another function, as when the reader of another capability is picked. So `read` is one that stays the
 * same between renders, a `useCallback` around `run`: one written inline starts the list over at every render of its
 * caller.
 */
export function pagingFromReader<Data, Cursor, Details>({ getCursor }: {
    getCursor: CursorGetter<Data, Cursor>,
}): DeclaredPaging<Data, Cursor, Details, { reader: PagingReader<Data, Cursor, Details> }, NothingUnbound> {
    return pagingOf(useGivenReader, getCursor)

    function useGivenReader(
        { reader }: { reader: PagingReader<Data, Cursor, Details> },
        startOver: () => void,
    ): PagingReader<Data, Cursor, Details> {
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

/**
 * `Paging.Provider`, which mounts a paging with nothing left to bind. It renders the provider the paging was declared
 * with, so no component is made at a mount.
 */
export function PagingProvider<Data, Cursor, Details, MountInput, Unbound, AuthorizerData>(
    props: PagingProviderProps<NoInfer<Data>, NoInfer<Cursor>, number, NoInfer<Details>> & NoInfer<MountInput> & {
        paging: NothingLeftToBind<Unbound> & Carrying<unknown, Invariant<Unbound>> & (
            | DeclaredPaging<Data, Cursor, Details, MountInput, NothingUnbound>
            | BoundPaging<Data, Cursor, Details, AuthorizerData>
        ),
    },
) {
    const { paging } = props
    if ('authorizerData' in paging) {
        const { paging: { [provider]: Provider }, authorizerData } = paging
        return <Provider {...props} authorizerData={authorizerData} />
    }
    const { [provider]: Provider } = paging
    return <Provider {...props} />
}

/** What the provider around holds of a paging. ESLint refuses it to all but the parts of `Paging`. */
export function usePagingData<Data, Cursor, Details>(paging: ReadablePaging<Data, Cursor, Details>) {
    const data = useContext(paging[context])
    if (!data) throw new Error('A part of Paging is not inside the Paging.Provider of its paging.')
    return data
}

/** A paging: hidden, its context and its provider, with what a mount gives beside it and what is still to bind. */
export type DeclaredPaging<Data, Cursor, Details, MountInput, Unbound> =
    & Carrying<unknown, Invariant<Unbound>>
    & ReadablePaging<Data, Cursor, Details>
    & {
        readonly [provider]: (
            props: PagingProviderProps<Data, Cursor, number, Details> & MountInput & Unbound
        ) => React.JSX.Element,
    }

/** A paging of a capability, whose mount gives nothing beside it. */
export type CapabilityPaging<Data, Cursor, Details, Unbound> =
    DeclaredPaging<Data, Cursor, Details, NothingUnbound, Unbound>

/** A paging with its authorizer data, as `PagingContext.bind` gives it. */
export type BoundPaging<Data, Cursor, Details, AuthorizerData> = {
    readonly paging: CapabilityPaging<Data, Cursor, Details, { authorizerData: AuthorizerData }>,
    readonly authorizerData: AuthorizerData,
}

/** Refuses a paging with something still to bind, and names what. */
type NothingLeftToBind<Unbound> = [keyof Unbound] extends [never]
    ? unknown
    : StillToBind<keyof Unbound, 'PagingContext.bind'>

type CursorGetter<Data, Cursor> = ({ lastElement, fetchedCount }: { lastElement: Data, fetchedCount: number }) => Cursor

/** How the provider reads a page, and whether the session it reads for is still loading. */
type Reader<Data, Cursor, PageSize extends number, Details> = {
    sessionLoading: boolean,
    read: (paging: ReadPageInput<PageSize, Cursor, Details>) => Promise<ActionReturn<Data[]>>,
}

/** The reader the mount of a paging made by `PagingContext.fromReader` is given. */
export type PagingReader<Data, Cursor, Details> = Reader<Data, Cursor, number, Details>

/**
 * The context and the provider, given a hook the provider calls for its reader with its props and
 * what starts the list over.
 */
function pagingOf<Data, Cursor, PageSize extends number, Details, ReaderInput>(
    useReader: (input: ReaderInput, startOver: () => void) => Reader<Data, Cursor, PageSize, Details>,
    getCursor: CursorGetter<Data, Cursor>,
): {
    [context]: ReactContextType<PagingData<Data, Cursor, PageSize, Details> | null>,
    [provider]: (props: PagingProviderProps<Data, Cursor, PageSize, Details> & ReaderInput) => React.JSX.Element,
} {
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
                failed: null,
            }
        }, [serverRenderedData, startPage])

        const [state, setState] = useState<PagingState<Data, Cursor, PageSize>>(generateStartState())
        const [details, setDetails] = useState<Details>(startDetails)
        const [loading, setLoading] = useState<boolean>(false)
        const detailsOfState = useRef(details)
        // Bumped by every reset, so a page asked for before a reset is dropped when it arrives.
        const resetCount = useRef(0)
        // Set at once, where `loading` is seen first at the next render, so a page asked for twice is read once.
        const lastReadFrom = useRef<PagingState<Data, Cursor, PageSize> | null>(null)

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
            // eslint-disable-next-line react-hooks/set-state-in-effect -- New details from the mount replace those set.
            setDetails(startDetails)
        }, [startDetails])

        const fetchPageAfter = useCallback(async (fromState: PagingState<Data, Cursor, PageSize>) => {
            if (reader.sessionLoading || lastReadFrom.current === fromState) return []
            lastReadFrom.current = fromState
            const resetCountAtRequest = resetCount.current
            setLoading(true)
            const result = await reader.read({
                details,
                page: fromState.page,
            }).catch(() => createActionError('UNKNOWN ERROR'))
            if (resetCountAtRequest !== resetCount.current) return []
            setLoading(false)
            setState(prevState => (
                prevState === fromState ? pagingStateAfterFetch(prevState, result, getCursorAfterFetch) : prevState
            ))
            return result.success ? result.data : []
        }, [details, reader])

        const loadMore = useCallback(async () => {
            if (state.allLoaded || state.failed || loading) return []
            return await fetchPageAfter(state)
        }, [state, loading, fetchPageAfter])

        // Made outside `retry`, so that `fetchPageAfter` knows two presses of one render as the same.
        const beforeFailure = { ...state, failed: null }
        const retry = async () => {
            if (!state.failed) return []
            setState(beforeFailure)
            return await fetchPageAfter(beforeFailure)
        }

        const refetch = useCallback(
            async () => await fetchPageAfter(resetState()),
            [fetchPageAfter, resetState]
        )

        return (
            <Context.Provider value={{
                state,
                loadMore,
                retry,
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

    return { [context]: Context, [provider]: Provider }
}
