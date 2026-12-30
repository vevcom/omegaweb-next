'use client'
import { leftBySave } from './checkValues'
import { AllowedContent, EditableContent, Presented } from './EditMode'
import { makeField, useOwnStore } from './Field'
import { createFormStore } from './formStore'
import { kinds as everyKind } from './Kinds/kinds'
import { makeList } from './List'
import { checkSent, saveItself, sendingOf, takenBySchema } from './sending'
import { makeShow, makeValues } from './Show'
import { makeStep, saveThroughSteps } from './steps'
import { makeSubmit } from './SubmitButton'
import { SubmitterContext, submitterStateOf } from './submitterContext'
import { useAfterSave } from './useAfterSave'
import { useSaveBefore } from './useSaveBefore'
import { ErrorLaidOverHere } from '@/components/Form/FormContext'
import Button from '@/components/UI/Button'
import SubmitButton from '@/components/UI/SubmitButton'
import { callOf } from '@/hooks/capabilities/callOf'
import { useVerdict } from '@/hooks/capabilities/decidedCapability'
import useSiteRouter from '@/hooks/useSiteRouter'
import { retryKeys } from '@/lib/retryKey/retryKeys'
import { softIssuesOf } from '@/services/softCheck'
import {
    createContext,
    useCallback,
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
import type { AnyInParts } from './sending'
import type { ShowOf, ValuesOf } from './Show'
import type { StepOf, Steps } from './steps'
import type { SubmitOf } from './SubmitButton'
import type { LastSaves } from './useSaveBefore'
import type { Colors } from '@/components/UI/SubmitButton'
import type { Confirmation } from '@/components/UI/ConfirmedSubmit'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { Call } from '@/hooks/capabilities/callOf'
import type { CallableCapability, InputPart, ParamsInput } from '@/hooks/capabilities/decidedCapability'
import type { AppHref } from '@/lib/sites/href'
import type { AnyEntryAuthorizer } from '@/services/serviceContract'
import type { AnySoftCheck } from '@/services/softCheck'
import type { FormEvent, MouseEvent, ReactNode } from 'react'
import type { z } from 'zod'

const AUTOSAVE_DELAY = 1000

/**
 * What `Submitter.fromCapability` and `Submitter.fromContract` build on: the form, `DecidedForm`, given the call of its
 * capability, and its members. `dataSchema` is the schema the capability's data is checked with, and `softCheck` the one
 * its values are checked with softly. `Sent` is what the capability takes, of which the form's `Data` is the `member`,
 * when it is given one.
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
    const lastSaves: LastSaves = new Map()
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
        Step: makeStep(OwnStoreContext, OwnStepsContext),
        Submit: makeSubmit(OwnStoreContext),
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
        const { call } = props
        const defaultValues = useMemo(
            () => (member ? { ...props.defaultValues, ...member } : props.defaultValues),
            [props.defaultValues],
        )
        const insideAnother = useContext(SubmitterContext)?.rendersForm ?? false
        const { refresh } = useSiteRouter()
        // In a transition, which lasts until the refreshed page is in place.
        const [refreshing, startRefresh] = useTransition()
        // One act is one set of values until it succeeds, so a send whose answer was lost is sent again as the same act.
        const [retry] = useState(retryKeys)
        // A save the form makes by itself sends with what was given at the last render.
        const latest = useRef({ call, refreshOnSuccess, refresh, retry })
        useEffect(() => {
            latest.current = { call, refreshOnSuccess, refresh, retry }
        })
        const refreshAsLastGiven = useCallback(() => latest.current.refresh(), [])
        const saveBefore = useSaveBefore({
            lastSaves, saveBar, target, defaultValues, startRefresh, refresh: refreshAsLastGiven,
        })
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
        const [kept, keep] = useState<Kept<Result>>({})
        const [steps] = useState<Steps<Data, Result>>(() => new Set())
        const submitState = useSyncExternalStore(store.subscribeToForm, store.submitState, store.submitState)
        const generalErrors = useSyncExternalStore(store.subscribeToForm, store.generalErrors, store.generalErrors)
        const unsaved = useSyncExternalStore(store.subscribeToChanges, store.unsaved, store.unsaved)
        useLayoutEffect(() => {
            if (defaultValues) store.takeDefaults(defaultValues)
        }, [store, defaultValues])
        const afterSave = useAfterSave({
            store,
            closePopUpOnSuccess,
            closePopUpDelayMs,
            refreshOnSuccess: Boolean(refreshOnSuccess),
            refresh: () => (saveBar ? startRefresh(refresh) : refresh()),
            refreshWhenGone: refreshAsLastGiven,
        })
        const submitterState = useMemo(
            () => submitterStateOf(store, {
                disabled: Boolean(disabled), submitColor, rendersForm: !autosave, leaving: afterSave.leaving,
            }),
            [store, disabled, submitColor, autosave, afterSave.leaving],
        )
        const takesSubmit = useSyncExternalStore(
            submitterState.subscribe,
            submitterState.takesSubmit,
            submitterState.takesSubmit,
        )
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

            keep({ result: saved.result })
            const navigateTo = navigateOnSuccess?.(saved.values, props.navigateWith, saved.result) ?? null
            afterSave.succeeded(navigateTo, () => ownSave?.end())
        }

        const saving = submitState === 'pending' || saveBefore.awaited
        const takesNoInput = afterSave.leaving || (Boolean(saveBar) && (saving || refreshing))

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

    function Progress({ children }: { children: (sent: PartsSent) => ReactNode }) {
        const store = useOwnStore(OwnStoreContext, 'The progress of a form')
        const sent = useSyncExternalStore(store.subscribeToForm, store.partsSent, store.partsSent)
        return sent === undefined ? null : children(sent)
    }
}

/** What the form a submitter renders takes: what it is mounted with, and the call of its capability. */
type DecidedFormProps<Data, NavigateWith, Result, Sent> =
    & FormProps<Data, NavigateWith>
    & {
        call: Call<Sent, Result>,
        /** What the form submits for, as `targetKeyOf` gives it. */
        target: string,
        children?: ReactNode,
    }

/**
 * What a function of what the action gave for the last submit of its form that succeeded renders,
 * given undefined before one has. It is for showing what came back, and runs no effect on it.
 */
type ResultShownOf<Result> = (props: { children: (result: Result | undefined) => ReactNode }) => ReactNode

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
}

type Kept<Result> = { result?: Result }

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
        const verdict = useVerdict(capability, owner.authorizerData)
        const call = callOf(capability, owner)
        const target = targetKeyOf([owner.params, owner.implementationParams])
        return <Presented
            key={target}
            verdict={verdict}
            editMode={given.editMode}
            fallback={given.fallback}
        >
            <DecidedForm {...side} call={call} target={target}>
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
