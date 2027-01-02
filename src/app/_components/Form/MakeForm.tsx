'use client'
import { leftBySave } from './checkValues'
import { AllowedContent, EditableContent, Presented } from './EditMode'
import { makeField, useOwnStore } from './Field'
import { createFormStore } from './formStore'
import { kinds as everyKind } from './Kinds/kinds'
import { makeList } from './List'
import { SelfSavingForm, useAutosaving } from './SelfSavingForm'
import { checkSent } from './sending'
import { makeShow, makeValues } from './Show'
import { makeStep } from './steps'
import { makeSubmit } from './SubmitButton'
import { makeSubmittedForm } from './SubmittedForm'
import { SubmitterContext, useReading } from './submitterContext'
import { callOf } from '@/hooks/capabilities/callOf'
import { useVerdict } from '@/hooks/capabilities/decidedCapability'
import { softIssuesOf } from '@/services/softCheck'
import { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react'
import type { AllowedProps, EditableProps, PresentedProps } from './EditMode'
import type { FieldOf } from './Field'
import type { DecidedFormProps, FormProps } from './formProps'
import type { FormStore, FormValues, PartsSent } from './formStore'
import type { KindSpec, Kinds } from './Kinds/kind'
import type { ListOf } from './List'
import type { AnyInParts } from './sending'
import type { ShowOf, ValuesOf } from './Show'
import type { StepOf, Steps } from './steps'
import type { SubmitOf } from './SubmitButton'
import type { LastSaved, NavigateOnSuccess } from './SubmittedForm'
import type { CallableCapability, InputPart, ParamsInput } from '@/hooks/capabilities/decidedCapability'
import type { AnyEntryAuthorizer } from '@/services/serviceContract'
import type { AnySoftCheck } from '@/services/softCheck'
import type { ReactNode } from 'react'
import type { z } from 'zod'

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
    navigateOnSuccess?: NavigateOnSuccess<NavigateWith, Result>,
    softCheck?: AnySoftCheck,
    revertToDefaultsOnError?: boolean,
    member?: FormValues,
    inParts?: AnyInParts,
}): {
    DecidedForm: (props: DecidedFormProps<Data, NavigateWith, Result, Sent>) => ReactNode,
} & FormMembers<Data, Specs, Result> & { Progress: ProgressOf } {
    // One context for each call, so that what is made here reads the store of the submitter made here.
    const OwnStoreContext = createContext<FormStore | null>(null)
    const OwnResultContext = createContext<LastSaved<Result>>({})
    const OwnStepsContext = createContext<Steps<Data, Result> | null>(null)
    const SubmittedForm = makeSubmittedForm<Data, NavigateWith, Result, Sent>({
        OwnResultContext, OwnStepsContext, navigateOnSuccess, inParts,
    })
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
        const { call, autosave, refreshOnSuccess, title, className, children } = props
        const defaultValues = useMemo(
            () => (member ? { ...props.defaultValues, ...member } : props.defaultValues),
            [props.defaultValues],
        )
        const insideAnother = useContext(SubmitterContext)?.saves === 'WHEN_SUBMITTED'
        const autosaving = useAutosaving({ call, refreshOnSuccess })
        const [store] = useState(() => createFormStore(
            values => (dataSchema === undefined ? [] : checkSent(dataSchema, inParts, values)),
            defaultValues,
            autosave ? autosaving : undefined,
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
        useLayoutEffect(() => {
            if (defaultValues) store.takeDefaults(defaultValues)
        }, [store, defaultValues])

        if (insideAnother) {
            throw new Error('A submitter is inside another submitter that has a button. The browser submits a form '
                + 'inside a form itself, which reloads the page and loses every value, so render the two beside each '
                + 'other, or make the outer one save itself.')
        }

        const form = {
            store,
            className: `
                relative w-full
                [&>h2]:mb-2
                ${className ?? ''}
            `,
            children: <>
                {title && <h2 className="text-base-content">{title}</h2>}
                {children}
            </>,
        }
        return <OwnStoreContext.Provider value={store}>
            {autosave
                ? <SelfSavingForm {...form} errorRoom={props.errorRoom} />
                : <SubmittedForm {...props} {...form} defaultValues={defaultValues} />}
        </OwnStoreContext.Provider>
    }

    function Result({ children }: { children: (result: Result | undefined) => ReactNode }) {
        const insideForm = useContext(OwnStoreContext) !== null
        const lastSaved = useContext(OwnResultContext)
        if (!insideForm) throw new Error('What a form\'s action gave is read outside that form.')
        return children(lastSaved.result)
    }

    function Progress({ children }: { children: (sent: PartsSent) => ReactNode }) {
        const store = useOwnStore(OwnStoreContext, 'The progress of a form')
        const sent = useReading(store.subscribeToForm, store.partsSent)
        return sent === undefined ? null : children(sent)
    }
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

    function Body({ render, own }: { render: (props: Props) => ReactNode, own: Props | undefined }) {
        if (own === undefined) throw new Error('A form that takes props of its own was mounted without them.')
        return render(own)
    }
}
