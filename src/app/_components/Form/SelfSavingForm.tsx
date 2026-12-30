'use client'
import { saveItself } from './sending'
import { selfSavingStateOf, SubmitterContext, useReading } from './submitterContext'
import { ErrorLaidOverHere } from '@/components/Form/FormContext'
import useSiteRouter from '@/hooks/useSiteRouter'
import { retryKeys } from '@/lib/retryKey/retryKeys'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { FormStore, FormValues } from './formStore'
import type { Call } from '@/hooks/capabilities/callOf'
import type { ReactNode } from 'react'

const AUTOSAVE_DELAY = 1000

/** A form that saves itself. It has nothing to submit, so it needs no `<form>` and may hold other forms. */
export function SelfSavingForm({ store, errorRoom = true, className, children }: {
    store: FormStore,
    errorRoom?: boolean,
    className: string,
    children: ReactNode,
}) {
    const submitterState = useMemo(() => selfSavingStateOf(store), [store])
    const error = useReading(store.subscribeToForm, store.generalErrors).at(0)
    useSaveWhenTakenAway(store)

    return <SubmitterContext.Provider value={submitterState}>
        <div className={className}>
            {children}
            {!errorRoom && (
                <ErrorLaidOverHere role="alert" className="text-s text-error">{error?.message}</ErrorLaidOverHere>
            )}
            {errorRoom && error && <p role="alert" className="mt-4 text-s text-error">{error.message}</p>}
        </div>
    </SubmitterContext.Provider>
}

/** In a layout cleanup, which runs before those of the fields, and so still sends their values. */
function useSaveWhenTakenAway(store: FormStore) {
    useLayoutEffect(() => () => void store.saveUnsaved(), [store])
}

/** How the store of a form that saves itself saves it, with what the form was given at its last render. */
export function useAutosaving<Data>(given: { call: Call<Data>, refreshOnSuccess: boolean | undefined }) {
    const { refresh } = useSiteRouter()
    const [retry] = useState(retryKeys)
    const latest = useRef({ ...given, refresh, retry })
    useEffect(() => {
        latest.current = { ...given, refresh, retry }
    })
    return { delayMs: AUTOSAVE_DELAY, save: (values: FormValues) => saveItself(latest.current, values) }
}
