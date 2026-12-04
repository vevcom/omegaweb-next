'use client'
import { checkValues, leftBySave } from './checkValues'
import { AllowedContent, EditableContent, OverlayPopUpContext, Presented } from './EditMode'
import { makeField, useOwnStore } from './Field'
import { GENERAL_ERROR, createFormStore } from './formStore'
import { kinds as everyKind } from './Kinds/kinds'
import { makeList } from './List'
import { makeShow, makeValues } from './Show'
import { SubmitterContext, submitterStateOf } from './submitterContext'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { ErrorLaidOverHere } from '@/components/Form/FormContext'
import Button from '@/components/UI/Button'
import SubmitButton from '@/components/UI/SubmitButton'
import { PopUpContext } from '@/contexts/PopUp'
import useCapability, { useVerdict } from '@/hooks/useCapability'
import useDomainContext from '@/hooks/useDomainContext'
import useSiteRouter from '@/hooks/useSiteRouter'
import { createActionError } from '@/services/actionError'
import { softIssuesOf } from '@/services/softCheck'
import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    useTransition,
} from 'react'
import type { AllowedProps, EditableProps, PresentedProps } from './EditMode'
import type { FieldOf } from './Field'
import type { FormStore, FormValues } from './formStore'
import type { KindSpec, Kinds, SpecsOf } from './Kinds/kind'
import type { ListOf } from './List'
import type { ShowOf, ValuesOf } from './Show'
import type { Colors, Confirmation } from '@/components/UI/SubmitButton'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { AuthorizerDataInput, CallableCapability, CapabilityInput, DecidedCapability } from '@/hooks/useCapability'
import type { ActionError, ActionReturn } from '@/services/actionTypes'
import type { ErrorMessage } from '@/services/error'
import type { AppHref } from '@/lib/sites/href'
import type { Awaitable } from '@/lib/awaitable'
import type { Rule, RuleData } from '@/services/serviceContract'
import type { AnySoftCheck, SoftCheck } from '@/services/softCheck'
import type { FormEvent, MouseEvent, ReactNode } from 'react'
import type { z } from 'zod'

const POP_UP_CLOSE_TIME = 2000

const AUTOSAVE_DELAY = 1000

/**
 * Binds a capability to a form. It is called at module scope in a `'use client'` file, since
 * that is where the schema of the capability can be imported, and gives an object of the submitter,
 * `Submitter`, its field, `Field`, what it shows by the value of a field, `Show`, its list, `List`,
 * what renders by some of its values, `Values`, what renders by what its action gave for the last
 * submit that succeeded, typed by the action, `Result`, what the submitter runs and awaits
 * around its save, `Step`, content shown as its form is with `editMode`, `Editable`, and content shown
 * to those its rule lets in, with no edit mode, `Allowed`. The submitter
 * is rendered around the fields: it holds the values, checks them with the schema of the capability
 * and submits them to its action. It renders its `fallback`, or nothing, for a user who may not submit.
 * The field takes the names of that schema, and writes to that submitter alone. With no field in
 * it, the submitter is a button that calls the action. With `autosave` it has no button, saves
 * itself and renders no `<form>`, so it may hold other submitters, which one with a button may not.
 * `kinds` is the table of kinds its field takes, `Form.kinds` when left out, and
 * `navigateOnSuccess` where to go after a save, from what was saved, the submitter's
 * `navigateWith` and what the action gave. `softCheck` is the capability of the operation a soft
 * check stands in the way of, whose check the form runs on its values as they change: what it
 * finds is shown at the field of its path and marks its tab, and never stops a save. With
 * `revertToDefaultsOnError` a refused save or submit puts back what the form started from or last
 * saved, and still shows why. A form that starts over, by a discard, a revert or new defaults, makes
 * anew only the input of each uncontrolled kind and the rows of each list, so what else it holds,
 * such as the forms in the items of an order, keeps its state. `member` is the member of a union data
 * schema the form is of, named by its discriminator, as `{ type: 'COMMITTEE' }`: the form is typed as
 * that member, and starts from the discriminator at that value and sends it with every submit, while
 * the whole union is what checks it.
 *
 * The submitter takes no function as a prop. What happens after a save is one of its props, and
 * what none of them covers is a `Step`.
 */
export function makeSubmitter<
    Params = never,
    Data extends FormValues = never,
    EntryRule extends Rule = Rule,
    ImplementationParams = never,
    Specs extends Record<string, KindSpec> = SpecsOf<typeof everyKind>,
    NavigateWith = never,
    Result = unknown,
    SoftInput = never,
    Member extends MemberOf<Data> = never,
>({
    capability,
    kinds,
    navigateOnSuccess,
    softCheck,
    revertToDefaultsOnError,
    member,
}: {
    capability: CallableCapability<Params, Data, EntryRule, ImplementationParams, Result>,
    kinds?: Kinds<Specs>,
    navigateOnSuccess?: (saved: FormValues, navigateWith: NavigateWith, result: Result) => AppHref | null,
    softCheck?: SoftCheckedCapability<FormDataOf<Data, Member>, SoftInput>,
    revertToDefaultsOnError?: boolean,
    member?: Member & OneKey<Member>,
}): {
    Submitter: (
        props: SubmitterProps<Params, FormDataOf<Data, Member>, EntryRule, ImplementationParams, NavigateWith>,
    ) => ReactNode,
    Editable: (props: EditableProps & AuthorizerDataInput<EntryRule>) => ReactNode,
    Allowed: (props: AllowedProps & AuthorizerDataInput<EntryRule>) => ReactNode,
} & FormMembers<FormDataOf<Data, Member>, Specs, Result> {
    const { DecidedForm, ...members } = makeForm<FormDataOf<Data, Member>, Specs, NavigateWith, Result, Data>({
        dataSchema: capability.data,
        kinds,
        navigateOnSuccess,
        softCheck: softCheck?.softCheck,
        revertToDefaultsOnError,
        member,
    })

    return { Submitter, Editable, Allowed, ...members }

    function Submitter(
        props: SubmitterProps<Params, FormDataOf<Data, Member>, EntryRule, ImplementationParams, NavigateWith>,
    ) {
        const params = 'params' in props ? props.params : undefined
        const implementationParams = 'implementationParams' in props ? props.implementationParams : undefined
        const decided = useCapability(capability, props)
        return <Presented
            key={targetKeyOf([params, implementationParams])}
            verdict={decided}
            editMode={props.editMode}
            fallback={props.fallback}
        >
            <DecidedForm {...props} decided={decided} />
        </Presented>
    }

    /**
     * Content the caller lays out, shown as the form is with `editMode`: in edit mode, to those the
     * capability's rule lets in, whom it gives the pencil, and with `overlay` in the pop-up of the
     * pencil overlay. Only the rule is decided, so it takes the rule's data and no params.
     */
    function Editable(props: EditableProps & AuthorizerDataInput<EntryRule>) {
        const given: { authorizerData?: RuleData<EntryRule>, children: ReactNode } = props
        return <EditableContent {...props} verdict={useVerdict(capability, given.authorizerData)} />
    }

    /**
     * Content the caller lays out, such as the button of a pop-up around the form, shown to those the
     * capability's rule lets in, with no edit mode and nothing registered, and `fallback` to the others.
     */
    function Allowed(props: AllowedProps & AuthorizerDataInput<EntryRule>) {
        const given: { authorizerData?: RuleData<EntryRule>, children: ReactNode } = props
        return <AllowedContent {...props} verdict={useVerdict(capability, given.authorizerData)} />
    }
}

/**
 * What `Form.Submitter` and `Form.SubSubmitter` give, with the form taking its capability decided,
 * `DecidedForm`, in place of the submitter. `dataSchema` is the schema the capability's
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
}: {
    dataSchema: z.ZodTypeAny | undefined,
    kinds?: Kinds<Specs>,
    navigateOnSuccess?: (saved: FormValues, navigateWith: NavigateWith, result: Result) => AppHref | null,
    softCheck?: AnySoftCheck,
    revertToDefaultsOnError?: boolean,
    member?: FormValues,
}): {
    DecidedForm: (props: DecidedFormProps<Data, NavigateWith, Result, Sent>) => ReactNode,
} & FormMembers<Data, Specs, Result> {
    // One context for each call, so that what is made here reads the store of the submitter made here.
    const OwnStoreContext = createContext<FormStore | null>(null)
    const OwnResultContext = createContext<Kept<Result> | null>(null)
    const OwnStepsContext = createContext<Steps<Data, Result> | null>(null)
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
    }

    function DecidedForm(props: DecidedFormProps<Data, NavigateWith, Result, Sent>) {
        const {
            title,
            submitText = 'Opprett',
            submitColor = 'primary',
            confirmation,
            refreshOnSuccess,
            closePopUpOnSuccess,
            closePopUpDelayMs = POP_UP_CLOSE_TIME,
            autosave,
            disabled,
            errorRoom,
            saveBar,
            submitButton = true,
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
        // A save the form makes by itself sends with what was given at the last render.
        const latest = useRef({ decided, refreshOnSuccess, refresh })
        useEffect(() => {
            latest.current = { decided, refreshOnSuccess, refresh }
        })
        const [store] = useState(() => createFormStore(
            values => (dataSchema === undefined ? [] : checkValues(dataSchema, values)),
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
            () => submitterStateOf(store, { disabled: Boolean(disabled), submitColor, rendersForm: !autosave }),
            [store, disabled, submitColor, autosave],
        )
        const [kept, keep] = useState<Kept<Result>>({})
        const [steps] = useState<Steps<Data, Result>>(() => new Set())
        const submitState = useSyncExternalStore(store.subscribeToForm, store.submitState, store.submitState)
        const generalErrors = useSyncExternalStore(store.subscribeToForm, store.generalErrors, store.generalErrors)
        const unsaved = useSyncExternalStore(store.subscribeToChanges, store.unsaved, store.unsaved)
        useEffect(() => {
            if (defaultValues) store.takeDefaults(defaultValues)
        }, [store, defaultValues])
        const popUp = useContext(PopUpContext)
        const overlayPopUp = useContext(OverlayPopUpContext)
        const closesPopUp = closePopUpOnSuccess ?? overlayPopUp ?? undefined
        const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
        // What is still to happen after a save belongs to this form, and a pop-up may be opened again before it has.
        const refreshOwed = useRef(false)
        const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
        useEffect(() => {
            const pending = timers.current
            return () => {
                pending.forEach(clearTimeout)
                // A pop-up closed by hand before its form's refresh was due still gets it.
                if (refreshOwed.current) latest.current.refresh()
            }
        }, [])
        // A form that is taken away with a change it has not saved saves it.
        useEffect(() => () => void store.saveUnsaved(), [store])

        if (insideAnother) {
            throw new Error('A submitter is inside another submitter that has a button. The browser submits a form '
                + 'inside a form itself, which reloads the page and loses every value, so render the two beside each '
                + 'other, or make the outer one save itself.')
        }
        const submit = async (event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            if (disabled) return
            const saved = await saveThroughSteps(store, steps, values => send(decided, values))
            if (!saved) return

            keep({ result: saved.result })
            const { navigateWith } = props
            const navigateTo = navigateOnSuccess && navigateWith !== undefined
                ? navigateOnSuccess(saved.values, navigateWith, saved.result)
                : null
            // A save may move the page it is on, so the page is refreshed with the push away from it and not before.
            const leavesPage = navigateTo !== null && !samePage(navigateTo, path)
            const refreshIfAsked = () => {
                if (!refreshOnSuccess) return
                if (saveBar) startRefresh(refresh)
                else refresh()
            }
            if (closesPopUp === undefined) {
                if (!leavesPage) refreshIfAsked()
            } else {
                // A refresh may take the form away, and with it the check mark and the focus, so in a
                // pop-up it waits for the close. It is no longer owed by then, so the unmount adds none.
                refreshOwed.current = Boolean(refreshOnSuccess) && !leavesPage
                // A success before the pop-up has closed gives it the whole delay again.
                clearTimeout(closing.current)
                closing.current = setTimeout(() => {
                    refreshOwed.current = false
                    if (!leavesPage) refreshIfAsked()
                    popUp?.remove(closesPopUp)
                }, closePopUpDelayMs)
                timers.current.add(closing.current)
            }
            timers.current.add(setTimeout(store.clearSuccess, SUCCESS_FEEDBACK_TIME))
            // Not taken back when the form is gone, as it is when its pop-up closes or its page is refreshed away.
            if (navigateTo !== null) {
                setTimeout(() => {
                    // The refresh also empties the router's cache, so back does not bring the page as it was.
                    if (leavesPage) refreshIfAsked()
                    push(navigateTo)
                }, SUCCESS_FEEDBACK_TIME)
            }
        }

        const ownButton = <SubmitButton
            color={submitColor}
            confirmation={confirmation}
            success={submitState === 'succeeded'}
            pending={submitState === 'pending'}
            generalErrors={generalErrors}
            className={saveBar ? 'm-0' : undefined}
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
                    inert={Boolean(saveBar) && (submitState === 'pending' || refreshing)}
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
        useEffect(() => {
            latest.current = props
        })
        useEffect(() => {
            steps?.add(latest)
            return () => {
                steps?.delete(latest)
            }
        }, [steps])
        if (!steps) throw new Error('A step is inside a form that saves itself, which runs none.')
        return null
    }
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
    if (!result.success) {
        store.refuse(issuesOf(result))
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

type SubmitterProps<Params, Data, EntryRule extends Rule, ImplementationParams, NavigateWith> =
    CapabilityInput<Params, EntryRule, ImplementationParams> & FormProps<Data, NavigateWith> & { children?: ReactNode }

export type DecidedFormProps<Data, NavigateWith, Result, Sent> =
    & FormProps<Data, NavigateWith>
    & { decided: DecidedCapability<Sent, Result>, children?: ReactNode }

/**
 * A key of every member of a union of objects with a literal one member holds there, as
 * `{ type: 'COMMITTEE' }`. Nothing for a schema of one object.
 */
export type MemberOf<Data> = [IsUnion<Data>] extends [true]
    ? { [Key in keyof Data]: Data extends unknown ? Discriminated<Key, Data[Key]> : never }[keyof Data]
    : never

type Discriminated<Key extends PropertyKey, Value> = Value extends string | number | boolean
    ? string extends Value ? never : number extends Value ? never : boolean extends Value ? never : Record<Key, Value>
    : never

/** The discriminator and nothing beside it, since every key of `member` is sent with every submit. */
export type OneKey<Member> = [IsUnion<keyof Member>] extends [true] ? never : unknown

type IsUnion<Data, Whole = Data> = Data extends unknown ? [Whole] extends [Data] ? false : true : never

/** What the form holds and sends: the member it is of, or the whole input of the schema without one. */
export type FormDataOf<Data, Member> = [Member] extends [never] ? Data : Extract<Data, Member>

/**
 * The capability of an operation whose entry has a soft check that reads names of this form, each
 * taking what the form holds there. A capability with no soft check is refused, and so is one
 * whose check reads a name the form lacks or takes less than the form holds under it.
 */
export type SoftCheckedCapability<Data, SoftInput> =
    & { readonly softCheck: SoftCheck<SoftInput> }
    & ([Exclude<keyof SoftInput, keyof Data>] extends [never]
        ? [Pick<Data, keyof SoftInput & keyof Data>] extends [SoftInput] ? unknown : never
        : never)

/**
 * What a function of what the action gave for the last submit of its form that succeeded renders,
 * given undefined before one has. It is for showing what came back, and runs no effect on it.
 */
export type ResultShownOf<Result> = (props: { children: (result: Result | undefined) => ReactNode }) => ReactNode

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
export type StepOf<Data, Result> = (props: StepProps<Data, Result>) => ReactNode

type StepProps<Data, Result> = {
    beforeSave?: (values: Data) => Awaitable<string | void>,
    afterSave?: (result: Result, values: Data) => Awaitable<string | void>,
}

/** The steps a form has mounted, in the order they were, each with the functions it was last given. */
type Steps<Data, Result> = Set<MountedStep<Data, Result>>

type MountedStep<Data, Result> = { current: StepProps<Data, Result> }

/** What `Form.Submitter` and `Form.SubSubmitter` give beside the submitter, each named by whoever takes it. */
export type FormMembers<Data, Specs extends Record<string, KindSpec>, Result> = {
    Field: FieldOf<Data, Specs>,
    Show: ShowOf<Data>,
    List: ListOf<Data>,
    Values: ValuesOf<Data>,
    Result: ResultShownOf<Result>,
    Step: StepOf<Data, Result>,
}

type Kept<Result> = { result?: Result }

/** What a submitter and a sub-submitter take of the form itself, and how it presents itself, beside its body. */
export type FormProps<Data, NavigateWith> = NavigateWithInput<NavigateWith> & SavedBy & PresentedProps & {
    title?: string,
    submitText?: string,
    submitColor?: Colors,
    confirmation?: Confirmation,
    refreshOnSuccess?: boolean,
    /** The pop-up closed after a success, which is the overlay's when the form stands in one, also with no key given. */
    closePopUpOnSuccess?: PopUpKeyType,
    /** How long after a success the pop-up of `closePopUpOnSuccess` closes, two seconds when left out. */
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
    /** False leaves the form's own button out, for a `Form.SubmitButton` placed among the children. */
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
type NavigateWithInput<NavigateWith> = [NavigateWith] extends [never]
    ? { navigateWith?: undefined }
    : { navigateWith: NavigateWith }

async function saveItself<Data>(
    { decided, refreshOnSuccess, refresh }: {
        decided: DecidedCapability<Data>,
        refreshOnSuccess?: boolean,
        refresh: () => void,
    },
    values: FormValues,
): Promise<ErrorMessage[]> {
    const result = await send(decided, takenBySchema<Data>(values))
    if (!result.success) return issuesOf(result)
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

/**
 * Whether the mouse went down on a button that submits this form, or opens the confirmation that
 * does: its own, a `Form.SubmitButton` or the button of its save bar. With touch the browser sends
 * the same mouse down before it moves the focus.
 */
function pressesSubmit(event: MouseEvent<HTMLFormElement>) {
    const button = event.target instanceof Element ? event.target.closest('button') : null
    return event.button === 0
        && button?.form === event.currentTarget
        && (button.type === 'submit' || button.dataset.confirmsSubmit !== undefined)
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
        // A step taken away while an earlier one ran is no longer run.
        if (!mounted.has(step)) continue
        try {
            const refusal = await run(step.current)
            if (typeof refusal === 'string') return refusal
        } catch {
            return GENERAL_ERROR
        }
    }
    return undefined
}

function issuesOf(refused: ActionError): ErrorMessage[] {
    return refused.error?.length ? refused.error : [{ message: GENERAL_ERROR }]
}

/** Values the check has let through, which the schema has taken, as the compiler cannot follow from a parse. */
function takenBySchema<Data>(values: FormValues): Data {
    return values as Data
}

/** An action that throws and does not return, as one whose request is cut off does, is refused as any other. */
async function send<Data, Result>(
    decided: DecidedCapability<Data, Result>,
    values: Data,
): Promise<ActionReturn<Result>> {
    try {
        if (decided.data === undefined) return await decided.action()
        return await decided.action({ data: values })
    } catch {
        return createActionError('UNKNOWN ERROR')
    }
}

function samePage(href: string, other: string) {
    return pathnameOf(href) === pathnameOf(other)
}

/** With every escape in one case: a browser keeps an address as it was typed, `%c3%a5` or `%C3%A5`. */
function pathnameOf(href: string) {
    return new URL(href, 'http://page').pathname.replace(/%[0-9a-f]{2}/gi, escape => escape.toUpperCase())
}
