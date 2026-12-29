'use client'
import { checkValues, leftBySave } from './checkValues'
import { AllowedContent, EditableContent, OverlayPopUpContext, Presented } from './EditMode'
import { makeField, useOwnStore } from './Field'
import { createFormStore } from './formStore'
import { samePathValue } from './paths'
import { kinds as everyKind } from './Kinds/kinds'
import { makeList } from './List'
import { makeShow, makeValues } from './Show'
import { makeSaveWith } from './SaveWith'
import { makeSubmit } from './SubmitButton'
import { SubmitterContext, submitterStateOf } from './submitterContext'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { ErrorLaidOverHere } from '@/components/Form/FormContext'
import Button from '@/components/UI/Button'
import SubmitButton from '@/components/UI/SubmitButton'
import { PopUpContext } from '@/contexts/PopUp'
import { useSubmission, useVerdict } from '@/hooks/capabilities/decidedCapability'
import useDomainContext from '@/hooks/useDomainContext'
import useSiteRouter from '@/hooks/useSiteRouter'
import { actionErrorMessages, actionErrorText, createActionError } from '@/services/actionError'
import { retryKeys } from '@/lib/retryKey/retryKeys'
import { softIssuesOf } from '@/services/softCheck'
import {
    createContext,
    startTransition,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    useTransition,
} from 'react'
import type { AllowedProps, EditableProps, PresentedProps } from './EditMode'
import type { FieldOf } from './Field'
import type { FormStore, FormValues, PartsSent } from './formStore'
import type { KindSpec, Kinds } from './Kinds/kind'
import type { ListOf } from './List'
import type { ShowOf, ValuesOf } from './Show'
import type { SaveWithOf } from './SaveWith'
import type { SubmitOf } from './SubmitButton'
import type { Colors } from '@/components/UI/SubmitButton'
import type { Confirmation } from '@/components/UI/ConfirmedSubmit'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { CallableCapability, DecidedCapability, InputPart, ParamsInput } from '@/hooks/capabilities/decidedCapability'
import type { ActionReturn } from '@/services/actionTypes'
import type { RetryKeys } from '@/lib/retryKey/retryKeys'
import type { ErrorMessage } from '@/services/error'
import type { AppHref } from '@/lib/sites/href'
import type { Awaitable } from '@/lib/awaitable'
import type { AnyEntryAuthorizer } from '@/services/serviceContract'
import type { AnySoftCheck } from '@/services/softCheck'
import type { FormEvent, MouseEvent, ReactNode } from 'react'
import type { z } from 'zod'

const POP_UP_CLOSE_TIME = 2000

const AUTOSAVE_DELAY = 1000

/**
 * What `Submitter.fromCapability` and `Submitter.fromContract` build on: the form taking its capability decided,
 * `DecidedForm`, and its members. `dataSchema` is the schema the capability's
 * data is checked with, and `softCheck` the one its values are checked with softly. `Sent` is what
 * the capability takes, of which the form's `Data` is the `member`, when it is given one.
 */
export function makeForm<
    Data extends Sent,
    Specs extends Record<string, KindSpec>,
    NavigateWith,
    Result = unknown,
    Sent extends FormValues = Data,
>({
    dataSchema,
    kinds,
    navigateOnSuccess,
    softCheck,
    revertToDefaultsOnError,
    member,
    inParts,
}: {
    dataSchema: z.ZodTypeAny | undefined,
    kinds?: Kinds<Specs>,
    // A method, whose parameters the compiler compares both ways, so that one that takes a `navigateWith` fits:
    // `NavigateWithInput` holds every mount to give it that, and gives none to the others.
    navigateOnSuccess?(saved: FormValues, navigateWith: NavigateWith | undefined, result: Result): AppHref | null,
    softCheck?: AnySoftCheck,
    revertToDefaultsOnError?: boolean,
    member?: FormValues,
    inParts?: AnyInParts,
}): {
    DecidedForm: (props: DecidedFormProps<Data, NavigateWith, Result, Sent>) => ReactNode,
} & FormMembers<Data, Specs, Result> & { Progress: ProgressOf } {
    // One context for each call, so that what is made here reads the store of the submitter made here.
    const OwnStoreContext = createContext<FormStore | null>(null)
    const OwnResultContext = createContext<Kept<Result> | null>(null)
    const OwnStepsContext = createContext<Steps<Data, Result> | null>(null)
    // The last save of each target from a form with a save bar, which outlasts the form, as when its pop-up is closed.
    const lastSaves = new Map<string, LastSave>()
    // A table left out is every kind, which is the default of `Specs`.
    const table = kinds ?? (everyKind as unknown as Kinds<Specs>)
    // The store holds values by path, which the compiler cannot follow to the schema's input.
    const Values = makeValues(OwnStoreContext) as ValuesOf<Data>

    return {
        DecidedForm,
        Field: makeField(OwnStoreContext, table),
        Show: makeShow(OwnStoreContext),
        List: makeList(OwnStoreContext),
        Values,
        Result,
        Step,
        Submit: makeSubmit(OwnStoreContext),
        SaveWith: makeSaveWith(OwnStoreContext),
        Progress,
    }

    function DecidedForm(props: DecidedFormProps<Data, NavigateWith, Result, Sent>) {
        const {
            title,
            submitText = 'Opprett',
            submitColor = 'primary',
            confirmation,
            refreshOnSuccess,
            closePopUpOnSuccess,
            closePopUpDelayMs,
            autosave,
            disabled,
            errorRoom,
            saveBar,
            target,
            submitButton = true,
            buttonClassName,
            className,
            children,
        } = props
        const { decided } = props
        const defaultValues = useMemo(
            () => (member ? { ...props.defaultValues, ...member } : props.defaultValues),
            [props.defaultValues],
        )
        const insideAnother = useContext(SubmitterContext)?.rendersForm ?? false
        const { refresh, push } = useSiteRouter()
        const { path } = useDomainContext()
        // In a transition, which lasts until the refreshed page is in place.
        const [refreshing, startRefresh] = useTransition()
        // From a success until the page or the pop-up the form stands in is gone.
        const [leaving, setLeaving] = useState(false)
        // The save of an earlier form of the same target, given the same defaults, so this one is of the page before it.
        const [awaited, setAwaited] = useState(() => {
            const lastSave = saveBar ? lastSaves.get(target) : undefined
            return samePathValue(lastSave?.startedFrom, defaultValues) ? lastSave : undefined
        })
        // One act is one set of values until it succeeds, so a send whose answer was lost is sent again as the same act.
        const [retry] = useState(retryKeys)
        // A save the form makes by itself sends with what was given at the last render.
        const latest = useRef({ decided, refreshOnSuccess, refresh, retry })
        useEffect(() => {
            latest.current = { decided, refreshOnSuccess, refresh, retry }
        })
        useEffect(() => {
            if (!awaited) return undefined
            let gone = false
            void awaited.over.then(() => {
                if (gone) return
                startRefresh(() => {
                    latest.current.refresh()
                    setAwaited(undefined)
                })
            })
            return () => {
                gone = true
            }
        }, [awaited])
        const [store] = useState(() => createFormStore(
            values => (dataSchema === undefined ? [] : checkSent(dataSchema, inParts, values)),
            defaultValues,
            autosave ? { delayMs: AUTOSAVE_DELAY, save: values => saveItself(latest.current, values) } : undefined,
            softCheck && {
                keys: softCheck.reads,
                issues: (values, startedFrom) => softIssuesOf(
                    softCheck,
                    leftBySave(dataSchema, values, startedFrom, softCheck.reads),
                ),
                settle: (sent, before) => leftBySave(dataSchema, sent, before, softCheck.reads),
            },
            { revertToDefaultsOnError, alwaysSent: member && Object.keys(member) },
        ))
        const submitterState = useMemo(
            () => submitterStateOf(store, { disabled: Boolean(disabled), submitColor, rendersForm: !autosave, leaving }),
            [store, disabled, submitColor, autosave, leaving],
        )
        const [kept, keep] = useState<Kept<Result>>({})
        const [steps] = useState<Steps<Data, Result>>(() => new Set())
        const submitState = useSyncExternalStore(store.subscribeToForm, store.submitState, store.submitState)
        const takesSubmit = useSyncExternalStore(
            submitterState.subscribe,
            submitterState.takesSubmit,
            submitterState.takesSubmit,
        )
        const generalErrors = useSyncExternalStore(store.subscribeToForm, store.generalErrors, store.generalErrors)
        const unsaved = useSyncExternalStore(store.subscribeToChanges, store.unsaved, store.unsaved)
        useLayoutEffect(() => {
            if (defaultValues) store.takeDefaults(defaultValues)
        }, [store, defaultValues])
        const popUp = useContext(PopUpContext)
        const overlayPopUp = useContext(OverlayPopUpContext)
        const closesPopUp = closePopUpOnSuccess ?? overlayPopUp ?? undefined
        // What is still to happen after the last save, each in place of what the save before it left. It belongs to this
        // form, and a pop-up may be opened again before it has.
        const refreshOwed = useRef(false)
        const closing = useRef<Timer>(undefined)
        const clearing = useRef<Timer>(undefined)
        const going = useRef<Timer>(undefined)
        const moveHeldBack = useRef<() => void>(undefined)
        const gone = useRef(false)
        useEffect(() => {
            gone.current = false
            return () => {
                gone.current = true
                clearTimeout(closing.current)
                clearTimeout(clearing.current)
                // A pop-up closed by hand before its form's refresh was due still gets it.
                if (refreshOwed.current) latest.current.refresh()
            }
        }, [])
        // A form that is taken away with a change it has not saved saves it, in a layout cleanup, which runs before its
        // fields' and so still sends them.
        useLayoutEffect(() => () => void store.saveUnsaved(), [store])

        if (insideAnother) {
            throw new Error('A submitter is inside another submitter that has a button. The browser submits a form '
                + 'inside a form itself, which reloads the page and loses every value, so render the two beside each '
                + 'other, or make the outer one save itself.')
        }
        const submit = async (event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            // A question stands outside the form, so its "Ja" submits it also while it is inert.
            if (disabled || leaving || store.submitState() === 'pending') return
            const answer = saveThroughSteps(store, steps, values => (inParts
                ? sendInParts(store, inParts, values, part => sendPartAsAct(decided, part, retry))
                : send(decided, values, retry)))
            // Pending already, unless the values were refused before they were sent.
            const ownSave = saveBar && store.submitState() === 'pending' ? saveFrom(defaultValues) : undefined
            if (ownSave) lastSaves.set(target, ownSave)
            const saved = await answer
            if (!saved) {
                if (ownSave && lastSaves.get(target) === ownSave) lastSaves.delete(target)
                ownSave?.end()
                moveHeldBack.current?.()
                moveHeldBack.current = undefined
                return
            }
            retry.succeeded()

            keep({ result: saved.result })
            const navigateTo = navigateOnSuccess?.(saved.values, props.navigateWith, saved.result) ?? null
            // A save may move the page it is on, so the page is refreshed with the push away from it and not before.
            const leavesPage = navigateTo !== null && !samePage(navigateTo, path)
            // A pop-up given a time of its own is there to be read, and a form that takes no input cannot be copied from.
            const closesSoon = closesPopUp !== undefined && closePopUpDelayMs === undefined
            setLeaving(leavesPage || closesSoon)
            if (!leavesPage) ownSave?.end()
            const refreshIfAsked = () => {
                if (!refreshOnSuccess) return
                if (saveBar) startRefresh(refresh)
                else refresh()
            }
            // The pop-up of a form that is gone is closed already, or holds something else by now.
            if (closesPopUp === undefined || gone.current) {
                if (!leavesPage) refreshIfAsked()
            } else {
                // A refresh may take the form away, and with it the check mark and the focus, so in a
                // pop-up it waits for the close. It is no longer owed by then, so the unmount adds none.
                refreshOwed.current = Boolean(refreshOnSuccess) && !leavesPage
                // A success before the pop-up has closed gives it the whole delay again.
                clearTimeout(closing.current)
                closing.current = setTimeout(() => {
                    // A save made since closes the pop-up itself once it succeeds, and shows its refusal in it.
                    if (store.submitState() === 'pending') return
                    refreshOwed.current = false
                    if (!leavesPage) {
                        refreshIfAsked()
                        setLeaving(false)
                    }
                    popUp?.remove(closesPopUp)
                }, closePopUpDelayMs ?? POP_UP_CLOSE_TIME)
            }
            clearTimeout(clearing.current)
            clearing.current = setTimeout(store.clearSuccess, SUCCESS_FEEDBACK_TIME)
            // Where the save before goes may be gone with this one, such as an address with the old name in it.
            clearTimeout(going.current)
            moveHeldBack.current = undefined
            // Not taken back when the form is gone, as it is when its pop-up closes or its page is refreshed away.
            if (navigateTo !== null) {
                // In one transition, so a form that is still there on the new page is open once that is in place.
                const move = () => startTransition(() => {
                    // The refresh also empties the router's cache, so back does not bring the page as it was.
                    if (leavesPage) refreshIfAsked()
                    push(navigateTo)
                    setLeaving(false)
                    ownSave?.end()
                })
                going.current = setTimeout(() => {
                    // A save made since goes where it says itself once it succeeds, and leaves this move to make if refused.
                    if (store.submitState() !== 'pending') move()
                    else {
                        moveHeldBack.current = () => {
                            // The reader may have left the page of a form that is gone, and is not taken back to it.
                            if (leavesPage || !gone.current) move()
                        }
                    }
                }, SUCCESS_FEEDBACK_TIME)
            }
        }

        const saving = submitState === 'pending' || awaited !== undefined
        const takesNoInput = leaving || (Boolean(saveBar) && (saving || refreshing))

        const ownButton = <SubmitButton
            color={submitColor}
            confirmation={confirmation}
            success={submitState === 'succeeded'}
            takesPress={takesSubmit}
            pending={saving}
            generalErrors={generalErrors}
            className={`
                ${saveBar ? 'm-0' : ''}
                ${buttonClassName ?? ''}
            `}
            disabled={disabled || (saveBar && !unsaved && submitState !== 'succeeded')}
        >
            {submitText}
        </SubmitButton>

        const formClassName = `
            relative w-full
            [&>h2]:mb-2
            ${className ?? ''}
        `
        const content = <>
            {title && <h2 className="text-base-content">{title}</h2>}
            <OwnResultContext.Provider value={kept}>
                <OwnStepsContext.Provider value={autosave ? null : steps}>{children}</OwnStepsContext.Provider>
            </OwnResultContext.Provider>
        </>

        // A form that saves itself has no button and nothing to submit, so it needs no <form> and may hold other forms.
        if (autosave) {
            return (
                <OwnStoreContext.Provider value={store}><SubmitterContext.Provider value={submitterState}>
                    <div className={formClassName}>
                        {content}
                        {errorRoom === false && (
                            <ErrorLaidOverHere role="alert" className="text-s text-error">
                                {generalErrors.at(0)?.message}
                            </ErrorLaidOverHere>
                        )}
                        {errorRoom !== false && generalErrors.length > 0 && (
                            <p role="alert" className="mt-4 text-s text-error">{generalErrors[0].message}</p>
                        )}
                    </div>
                </SubmitterContext.Provider></OwnStoreContext.Provider>
            )
        }

        return (
            <OwnStoreContext.Provider value={store}><SubmitterContext.Provider value={submitterState}>
                <form
                    className={formClassName}
                    onSubmit={submit}
                    onMouseDown={event => {
                        if (pressesSubmit(event)) holdUntilReleased(store)
                    }}
                    inert={takesNoInput}
                >
                    {content}
                    {!saveBar && submitButton && ownButton}
                    {saveBar && <div className="
                        sticky -bottom-1 z-2 flex items-start justify-between gap-3 mt-auto pt-3 pb-1 border-t
                        border-base-300 bg-base-100
                    ">
                        <p className="m-0 py-2 text-base-content/80">
                            {unsaved ? 'Du har ulagrede endringer.' : 'Alt er lagret.'}
                        </p>
                        <div className="flex items-start gap-2">
                            {unsaved && <Button type="button" color="neutral" className="m-0" onClick={store.discard}>
                                Forkast
                            </Button>}
                            {submitButton && ownButton}
                        </div>
                    </div>}
                </form>
            </SubmitterContext.Provider></OwnStoreContext.Provider>
        )
    }

    function Result({ children }: { children: (result: Result | undefined) => ReactNode }) {
        const shown = useContext(OwnResultContext)
        if (!shown) throw new Error('What a form\'s action gave is read outside that form.')
        return children(shown.result)
    }

    function Step(props: StepProps<Data, Result>) {
        useOwnStore(OwnStoreContext, 'A step')
        const steps = useContext(OwnStepsContext)
        // Read when the step runs, so a step given new functions needs no memoising.
        const latest = useRef(props)
        useLayoutEffect(() => {
            latest.current = props
        })
        useLayoutEffect(() => {
            steps?.add(latest)
            return () => {
                steps?.delete(latest)
            }
        }, [steps])
        if (!steps) throw new Error('A step is inside a form that saves itself, which runs none.')
        return null
    }

    function Progress({ children }: { children: (sent: PartsSent) => ReactNode }) {
        const store = useOwnStore(OwnStoreContext, 'The progress of a form')
        const sent = useSyncExternalStore(store.subscribeToForm, store.partsSent, store.partsSent)
        return sent === undefined ? null : children(sent)
    }
}

/** What `makeForm` reads of `InParts`, whatever its list holds, which only the declaration's type follows. */
type AnyInParts = { name: string, partsOf(list: unknown[]): unknown[][] }

/**
 * Sends a list in parts, one call for each, in order, each with the other values as they are, and takes each part the
 * server saves out of the field, so a refused part stops the rest and leaves what was not saved. It gives what the
 * last call gave, or the refusal, and leaves in the store how many parts were saved before that call.
 */
export async function sendInParts<Data extends FormValues, Result>(
    store: FormStore,
    { name, partsOf }: AnyInParts,
    values: Data,
    sendPart: (values: Data) => Promise<ActionReturn<Result>>,
): Promise<ActionReturn<Result>> {
    const parts = partsToSend(partsOf, values[name])
    let answer: ActionReturn<Result> | undefined
    let sent = 0
    for (const part of parts) {
        store.setPartsSent({ sent, of: parts.length })
        answer = await sendPart({ ...values, [name]: part })
        if (!answer.success) break
        store.takeSent(name, part)
        sent += 1
    }
    return answer ?? createActionError('UNKNOWN ERROR')
}

/**
 * The issues that stand in the way of sending the values: with a list sent in parts, those of the first part that
 * has any, since the schema checks what one call sends.
 */
export function checkSent(dataSchema: z.ZodTypeAny, inParts: AnyInParts | undefined, values: FormValues) {
    if (!inParts) return checkValues(dataSchema, values)
    const { name, partsOf } = inParts
    return partsToSend(partsOf, values[name])
        .map(part => checkValues(dataSchema, { ...values, [name]: part }))
        .find(issues => issues.length > 0) ?? []
}

/** The parts of a list, and the empty list as one part, so that what the schema says of it is said. */
function partsToSend(partsOf: AnyInParts['partsOf'], held: unknown): unknown[][] {
    const list: unknown[] = Array.isArray(held) ? held : []
    const parts = partsOf(list)
    return parts.length > 0 ? parts : [list]
}

/**
 * Submits the values once they pass the check, around the steps of the form: each `beforeSave`, the
 * action and each `afterSave`, the steps in the order they were mounted and each awaited, and each
 * given the values sent. A step that refuses stops the rest, and its message is the form's error,
 * which after the save puts nothing back. The form counts as saved, and gives what was sent and what
 * the action gave, only once every step has let it through. The submit is under way until then, so a
 * second one sends nothing.
 */
export async function saveThroughSteps<Data extends FormValues, Result>(
    store: FormStore,
    steps: Steps<Data, Result>,
    sendValues: (values: Data) => Promise<ActionReturn<Result>>,
): Promise<{ values: Data, result: Result } | undefined> {
    const submitted = store.startSubmit()
    if (submitted === undefined) return undefined
    const values = takenBySchema<Data>(submitted)
    // A step mounted while the submit is under way runs from the next, so none runs half of one.
    const ofThisSubmit = Array.from(steps)

    const refusedBefore = await runSteps(ofThisSubmit, steps, step => step.beforeSave?.(values))
    if (refusedBefore !== undefined) {
        store.refuse([{ message: refusedBefore }])
        return undefined
    }
    const result = await sendValues(values)
    const parts = store.partsSent()
    if (parts) store.setPartsSent(undefined)
    if (!result.success) {
        // What the server refused is the form's error, whatever comes of the steps, so each runs also after one that throws.
        for (const step of parts ? ofThisSubmit : []) {
            await runSteps([step], steps, ({ afterPartRefused }) => afterPartRefused?.())
        }
        store.refuse(actionErrorMessages(result))
        return undefined
    }
    const refusedAfter = await runSteps(ofThisSubmit, steps, step => step.afterSave?.(result.data, values))
    if (refusedAfter !== undefined) {
        store.refuseSaved([{ message: refusedAfter }])
        return undefined
    }

    store.succeed()
    return { values, result: result.data }
}

/** What the form a submitter renders takes: what it is mounted with, and its capability decided for the session. */
type DecidedFormProps<Data, NavigateWith, Result, Sent> =
    & FormProps<Data, NavigateWith>
    & {
        decided: DecidedCapability<Sent, Result>,
        /** What the form submits for, as `targetKeyOf` gives it. */
        target: string,
        children?: ReactNode,
    }

/** `over` is resolved by `end`, once a page read again has what was saved, or the save is refused. */
type LastSave = { startedFrom: FormValues | undefined, over: Promise<void>, end: () => void }

/**
 * What a function of what the action gave for the last submit of its form that succeeded renders,
 * given undefined before one has. It is for showing what came back, and runs no effect on it.
 */
type ResultShownOf<Result> = (props: { children: (result: Result | undefined) => ReactNode }) => ReactNode

/**
 * What a submitter runs and awaits around its save, placed inside its form. `beforeSave` runs once
 * the values have passed the check, before the action is called, and `afterSave` once the action has
 * succeeded, given what it gave. Each is given the values sent, as the action's data takes them,
 * which what is typed while the save is under way does not change. Each refuses by giving a message,
 * which is the form's error, and lets the save go on by giving nothing. A refusal before sends
 * nothing, and one after leaves the form unsaved with the values as sent, also with
 * `revertToDefaultsOnError`, and with no success, result, refresh, close or navigation. A submit runs
 * the steps mounted when it starts. The form waits for each, so a step must settle: resolve, refuse
 * or throw. It renders nothing, and throws in a form that saves itself.
 */
type StepOf<Data, Result> = (props: StepProps<Data, Result>) => ReactNode

type StepProps<Data, Result> = {
    beforeSave?: (values: Data) => Awaitable<string | void>,
    afterSave?: (result: Result, values: Data) => Awaitable<string | void>,
    /**
     * Run in place of `afterSave` when the server refuses a part of a list sent in parts. The parts before it are saved,
     * and some of its own items may be. It is for showing what was saved, and cannot refuse.
     */
    afterPartRefused?: () => Awaitable<void>,
    /**
     * Whether its functions run also when the step is gone by then, as when the pop-up is closed while the save is
     * under way. It is for what is outside the form.
     */
    runsWhenGone?: boolean,
}

/** The steps a form has mounted, in the order they were, each with the functions it was last given. */
type Steps<Data, Result> = Set<MountedStep<Data, Result>>

type MountedStep<Data, Result> = { current: StepProps<Data, Result> }

/** What renders while a list is sent in parts, given how many are saved of how many, and nothing otherwise. */
export type ProgressOf = (props: { children: (sent: PartsSent) => ReactNode }) => ReactNode

/** What the body of a declared form is given. */
export type FormMembers<Data, Specs extends Record<string, KindSpec>, Result> = {
    Field: FieldOf<Data, Specs>,
    Show: ShowOf<Data>,
    List: ListOf<Data>,
    Values: ValuesOf<Data>,
    Result: ResultShownOf<Result>,
    Step: StepOf<Data, Result>,
    Submit: SubmitOf<Data>,
    SaveWith: SaveWithOf<Data>,
}

type Kept<Result> = { result?: Result }

type Timer = ReturnType<typeof setTimeout> | undefined

/** What a submitter takes of the form itself, and how it presents itself, beside its body. */
type FormProps<Data, NavigateWith> = NavigateWithInput<NavigateWith> & SavedBy & PresentedProps & {
    title?: string,
    submitText?: ReactNode,
    submitColor?: Colors,
    /** The class of the form's own button. */
    buttonClassName?: string,
    confirmation?: Confirmation,
    refreshOnSuccess?: boolean,
    /** The pop-up closed after a success, which is the overlay's when the form stands in one, also with no key given. */
    closePopUpOnSuccess?: PopUpKeyType,
    /**
     * How long after a success the pop-up of `closePopUpOnSuccess` stays open to be read, where the form still takes
     * input. Left out, the pop-up closes after two seconds, in which the form takes none.
     */
    closePopUpDelayMs?: number,
    /**
     * What the fields start as. Given again with other values, such as by a page refreshed after a
     * save, they are taken when nothing is unsaved, and are otherwise what discard puts back.
     */
    defaultValues?: Partial<Data>,
    /**
     * Puts the button in a bar at the bottom that says whether anything is unsaved and offers to
     * discard it. The form takes no input while a save and its refresh are under way.
     */
    saveBar?: boolean,
    /** False leaves the form's own button out, for a `Form.SubmitButton` placed in the body. */
    submitButton?: boolean,
    className?: string,
}

/**
 * A form that saves itself has no button to disable or to put in a bar, and may lay its error of no
 * field over what is below it.
 */
type SavedBy = {
    /**
     * Saves a second after the last change, and at once when a field is left or the form is taken
     * away. It is read once, when the form is first rendered. It renders no `<form>`, so it may hold
     * other submitters, and Enter in a field does not save it.
     */
    autosave: true,
    disabled?: undefined,
    saveBar?: undefined,
    /**
     * False lays the form's own error that belongs to no field over what is below the form, so
     * nothing moves when it comes or goes.
     */
    errorRoom?: boolean,
} | {
    autosave?: false,
    /** Its buttons cannot be pressed and Enter in a field does not submit. Why is the page's to say. */
    disabled?: boolean,
    errorRoom?: undefined,
}

/** What the bound `navigateOnSuccess` is given beside the values saved, such as the config of the pages it goes to. */
type NavigateWithInput<NavigateWith> = [NavigateWith] extends [undefined]
    ? { navigateWith?: undefined }
    : { navigateWith: NavigateWith }

async function saveItself<Data>(
    { decided, refreshOnSuccess, refresh, retry }: {
        decided: DecidedCapability<Data>,
        refreshOnSuccess?: boolean,
        refresh: () => void,
        retry: RetryKeys,
    },
    values: FormValues,
): Promise<ErrorMessage[]> {
    const result = await send(decided, takenBySchema<Data>(values), retry)
    if (!result.success) return actionErrorMessages(result)
    retry.succeeded()
    if (refreshOnSuccess) refresh()
    return []
}

/**
 * The key a form is rendered under, so it is made anew when what it submits for changes. It is
 * compared by value, whatever the order of the keys, so params a page builds anew at each render keep the form.
 */
export function targetKeyOf(target: unknown[]) {
    return JSON.stringify(target, (_, value: unknown) => (
        typeof value === 'object' && value !== null && !Array.isArray(value)
            ? Object.fromEntries(Object.entries(value).sort(([one], [other]) => (one < other ? -1 : 1)))
            : value
    ))
}

function saveFrom(startedFrom: FormValues | undefined): LastSave {
    let end: () => void = () => undefined
    const over = new Promise<void>(resolve => {
        end = resolve
    })
    return { startedFrom, over, end }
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

/** The message of the first step that refuses, a step that throws refusing as an action that throws does. */
async function runSteps<Data, Result>(
    ofThisSubmit: MountedStep<Data, Result>[],
    mounted: Steps<Data, Result>,
    run: (step: StepProps<Data, Result>) => Awaitable<string | void>,
): Promise<string | undefined> {
    for (const step of ofThisSubmit) {
        // A step taken away since is no longer run, unless what it does is for what is outside the form.
        if (!mounted.has(step) && !step.current.runsWhenGone) continue
        try {
            const refusal = await run(step.current)
            if (typeof refusal === 'string') return refusal
        } catch {
            return actionErrorText(createActionError('UNKNOWN ERROR'))
        }
    }
    return undefined
}

/** Values the check has let through, which the schema has taken, as the compiler cannot follow from a parse. */
function takenBySchema<Data>(values: FormValues): Data {
    return values as Data
}

/** An action that throws and does not return, as one whose request is cut off does, is refused as any other. */
async function send<Data, Result>(
    decided: DecidedCapability<Data, Result>,
    values: Data,
    retry: RetryKeys,
): Promise<ActionReturn<Result>> {
    try {
        if (decided.data === undefined) return await decided.action()
        if (!decided.retryGuard) return await decided.action({ data: values })
        return await decided.action({ data: values, retryKey: retry.keyFor(values) })
    } catch {
        return createActionError('UNKNOWN ERROR')
    }
}

/** A part that is saved is taken out of the list, so the next is an act of its own, also one of the same values. */
async function sendPartAsAct<Data, Result>(decided: DecidedCapability<Data, Result>, part: Data, retry: RetryKeys) {
    const answer = await send(decided, part, retry)
    if (answer.success) retry.succeeded()
    return answer
}

function samePage(href: string, other: string) {
    return pathnameOf(href) === pathnameOf(other)
}

/** With every escape in one case: a browser keeps an address as it was typed, `%c3%a5` or `%C3%A5`. */
function pathnameOf(href: string) {
    return new URL(href, 'http://page').pathname.replace(/%[0-9a-f]{2}/gi, escape => escape.toUpperCase())
}

/**
 * What `Form.Form` and the gates render of a form, each given the capability and the values bound to it. Its form
 * is made anew when its params or implementation params change, compared by value, and keeps what it holds when the
 * authorizer's data or its own values change.
 */
export type FormParts<Side, Capability, Owner> = {
    Mount: (props: { capability: Capability, side: Side, owner: Owner }) => ReactNode,
    Editable: (props: { capability: Capability, gate: EditableProps, owner: Owner }) => ReactNode,
    Allowed: (props: { capability: Capability, gate: AllowedProps, owner: Owner }) => ReactNode,
}

/**
 * What `Form.Form` takes beside the submitter: the form's props and its own values, and no params, which are bound. A
 * form that sends a list in parts does not save itself.
 */
export type FormSide<Data, NavigateWith, Props, PartedName = never> =
    & ParamsInput<never>
    & FormProps<Data, NavigateWith>
    & InputPart<'props', Props, [Props] extends [never] ? true : false>
    & ([PartedName] extends [never] ? unknown : { autosave?: false })

/** The owner's values as a form reads them: its authorizer and implementation params are the owner's, and not its own. */
type FormOwner<Params> = { params?: Params, implementationParams?: unknown, authorizerData?: unknown }

type FormCapability<Params, Sent, Result> = CallableCapability<Params, Sent, AnyEntryAuthorizer, unknown, Result>

export function formParts<Params, Data, NavigateWith, Result, Sent, Props>(
    DecidedForm: (props: DecidedFormProps<Data, NavigateWith, Result, Sent>) => ReactNode,
    body: ReactNode | ((props: Props) => ReactNode),
): FormParts<FormSide<Data, NavigateWith, Props>, FormCapability<Params, Sent, Result>, FormOwner<Params>> {
    return { Mount, Editable, Allowed }

    function Mount({ capability, side, owner }: {
        capability: FormCapability<Params, Sent, Result>,
        side: FormSide<Data, NavigateWith, Props>,
        owner: FormOwner<Params>,
    }) {
        const given: { props?: Props } & PresentedProps = side
        const decided = useSubmission(capability, owner).decide(owner.params)
        const target = targetKeyOf([owner.params, owner.implementationParams])
        return <Presented
            key={target}
            verdict={decided}
            editMode={given.editMode}
            fallback={given.fallback}
        >
            <DecidedForm {...side} decided={decided} target={target}>
                {typeof body === 'function' ? <Body render={body} own={given.props} /> : body}
            </DecidedForm>
        </Presented>
    }

    function Editable({ capability, gate, owner }: {
        capability: FormCapability<Params, Sent, Result>,
        gate: EditableProps,
        owner: FormOwner<Params>,
    }) {
        return <EditableContent {...gate} verdict={useVerdict(capability, owner.authorizerData)} />
    }

    function Allowed({ capability, gate, owner }: {
        capability: FormCapability<Params, Sent, Result>,
        gate: AllowedProps,
        owner: FormOwner<Params>,
    }) {
        return <AllowedContent {...gate} verdict={useVerdict(capability, owner.authorizerData)} />
    }

    /** The body of a form that takes values of its own, which the compiler holds every mount to give. */
    function Body({ render, own }: { render: (props: Props) => ReactNode, own: Props | undefined }) {
        if (own === undefined) throw new Error('A form that takes props of its own was mounted without them.')
        return render(own)
    }
}
