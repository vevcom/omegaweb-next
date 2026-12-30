'use client'
import { sendingOf, takenBySchema } from './sending'
import { saveThroughSteps } from './steps'
import { ButtonOfForm } from './SubmitButton'
import { SubmitterContext, submittedStateOf, useReading } from './submitterContext'
import { useAfterSave } from './useAfterSave'
import { useSaveBefore } from './useSaveBefore'
import Button from '@/components/UI/Button'
import useSiteRouter from '@/hooks/useSiteRouter'
import { retryKeys } from '@/lib/retryKey/retryKeys'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import type { SubmittedFormProps } from './formProps'
import type { FormStore, FormValues } from './formStore'
import type { AnyInParts } from './sending'
import type { Steps } from './steps'
import type { LastSaves } from './useSaveBefore'
import type { AppHref } from '@/lib/sites/href'
import type { Context, FormEvent, MouseEvent, ReactNode } from 'react'

export function makeSubmittedForm<Data extends Sent, NavigateWith, Result, Sent extends FormValues>({
    OwnResultContext, OwnStepsContext, navigateOnSuccess, inParts,
}: {
    OwnResultContext: Context<LastSaved<Result>>,
    OwnStepsContext: Context<Steps<Data, Result> | null>,
    navigateOnSuccess: NavigateOnSuccess<NavigateWith, Result> | undefined,
    inParts: AnyInParts | undefined,
}) {
    const lastSaves: LastSaves = new Map()

    return function SubmittedForm({
        store,
        call,
        target,
        defaultValues,
        submitText = 'Opprett',
        submitColor = 'primary',
        confirmation,
        refreshOnSuccess,
        closePopUpOnSuccess,
        closePopUpDelayMs,
        navigateWith,
        disabled = false,
        saveBar = false,
        submitButton = true,
        buttonClassName,
        className,
        children,
    }: SubmittedFormProps<NavigateWith, Result, Sent>) {
        const { refresh } = useSiteRouter()
        const refreshAsLastGiven = useStableCallToLatest(refresh)
        const [refreshing, startRefresh] = useTransition()
        // One act is one set of values until it succeeds, so a send whose answer was lost is sent again as the same act.
        const [retry] = useState(retryKeys)
        const [lastSaved, setLastSaved] = useState<LastSaved<Result>>({})
        const [steps] = useState<Steps<Data, Result>>(() => new Set())
        const submitState = useReading(store.subscribeToForm, store.submitState)
        const unsaved = useReading(store.subscribeToChanges, store.unsaved)
        const saveBefore = useSaveBefore({
            lastSaves, saveBar, target, defaultValues, startRefresh, refresh: refreshAsLastGiven,
        })
        const afterSave = useAfterSave({
            store,
            closePopUpOnSuccess,
            closePopUpDelayMs,
            refreshOnSuccess: Boolean(refreshOnSuccess),
            refresh: () => (saveBar ? startRefresh(refresh) : refresh()),
            refreshWhenGone: refreshAsLastGiven,
        })
        const submitterState = useMemo(
            () => submittedStateOf(store, { disabled, submitColor, leaving: afterSave.leaving }),
            [store, disabled, submitColor, afterSave.leaving],
        )

        const submit = async (event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            // A question stands outside the form, so its "Ja" submits it also while it is inert.
            if (disabled || afterSave.leaving || store.submitState() === 'pending') return
            const submitted = store.startSubmit()
            const answer = submitted && saveThroughSteps(
                store, takenBySchema<Data>(submitted), steps, sendingOf({ store, call, retry, inParts }),
            )
            const ownSave = submitted && saveBar ? saveBefore.begin() : undefined
            const saved = await answer
            if (!saved) {
                ownSave?.refused()
                afterSave.refused()
                return
            }
            retry.succeeded()

            setLastSaved({ result: saved.result })
            const navigateTo = navigateOnSuccess?.(saved.values, navigateWith, saved.result) ?? null
            afterSave.succeeded(navigateTo, () => ownSave?.end())
        }

        const saving = submitState === 'pending' || saveBefore.awaited
        const ownButton = submitButton && <ButtonOfForm
            part="The form's own button"
            confirmation={confirmation}
            waitsForAnother={saveBefore.awaited}
            nothingToSubmit={saveBar && !unsaved}
            className={`
                ${saveBar ? 'm-0' : ''}
                ${buttonClassName ?? ''}
            `}
        >
            {submitText}
        </ButtonOfForm>

        return <SubmitterContext.Provider value={submitterState}>
            <form
                className={className}
                onSubmit={submit}
                onMouseDown={event => {
                    if (pressesSubmit(event)) holdUntilReleased(store)
                }}
                inert={afterSave.leaving || (saveBar && (saving || refreshing))}
            >
                <OwnResultContext.Provider value={lastSaved}>
                    <OwnStepsContext.Provider value={steps}>{children}</OwnStepsContext.Provider>
                </OwnResultContext.Provider>
                {saveBar ? <SaveBar unsaved={unsaved} discard={store.discard}>{ownButton}</SaveBar> : ownButton}
            </form>
        </SubmitterContext.Provider>
    }
}

export type LastSaved<Result> = { result?: Result }

/**
 * A method, whose parameters the compiler compares both ways, so that one that takes a `navigateWith` fits:
 * `NavigateWithInput` holds every mount to give it that, and gives none to the others.
 */
export type NavigateOnSuccess<NavigateWith, Result> = {
    of(saved: FormValues, navigateWith: NavigateWith | undefined, result: Result): AppHref | null,
}['of']

function useStableCallToLatest(given: () => void) {
    const latest = useRef(given)
    useEffect(() => {
        latest.current = given
    })
    return useCallback(() => latest.current(), [])
}

function SaveBar({ unsaved, discard, children }: { unsaved: boolean, discard: () => void, children: ReactNode }) {
    return <div className="
        sticky -bottom-1 z-2 flex items-start justify-between gap-3 mt-auto pt-3 pb-1 border-t border-base-300 bg-base-100
    ">
        <p className="m-0 py-2 text-base-content/80">
            {unsaved ? 'Du har ulagrede endringer.' : 'Alt er lagret.'}
        </p>
        <div className="flex items-start gap-2">
            {unsaved && <Button type="button" color="neutral" className="m-0" onClick={discard}>
                Forkast
            </Button>}
            {children}
        </div>
    </div>
}

/**
 * Whether the mouse went down on a button that submits this form or asks before it does: its own, a
 * `Form.SubmitButton` or the button of its save bar. With touch the browser sends the same mouse down
 * before it moves the focus.
 */
function pressesSubmit(event: MouseEvent<HTMLFormElement>) {
    const button = event.target instanceof Element ? event.target.closest('button') : null
    return event.button === 0
        && button?.form === event.currentTarget
        && button.type === 'submit'
}

/**
 * The press lasts until the mouse goes up anywhere, which is after the field the press left was left.
 * It is released a moment after, when the click that may follow has submitted or opened the confirmation.
 */
function holdUntilReleased(store: FormStore) {
    store.pressSubmit()
    document.addEventListener('mouseup', () => setTimeout(store.releaseSubmit), { once: true })
}
