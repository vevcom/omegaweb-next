'use client'
import { leftBySave } from './checkValues'
import { Presented } from './EditMode'
import { makeField, useOwnStore } from './Field'
import { createFormStore } from './formStore'
import { kinds as everyKind } from './Kinds/kinds'
import { makeList } from './List'
import { SelfSavingForm, useAutosaving } from './SelfSavingForm'
import { checkSent, keepingPart } from './sending'
import { makeShow, makeValues } from './Show'
import { makeStep } from './steps'
import { makeSubmit } from './SubmitButton'
import { makeSubmittedForm } from './SubmittedForm'
import { SubmitterContext, useReading } from './submitterContext'
import { callOf } from '@/hooks/capabilities/callOf'
import { useVerdict } from '@/hooks/capabilities/decidedCapability'
import { softIssuesOf } from '@/services/softCheck'
import { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react'
import type { PresentedProps } from './EditMode'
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
import type { BoundValues } from '@/lib/capabilities/bound'
import type { FormParts } from '@/lib/capabilities/boundTypes'
import type { AnyEntryAuthorizer } from '@/services/serviceContract'
import type { AnySoftCheck } from '@/services/softCheck'
import type { Context, ReactNode } from 'react'

/** A form made from its declaration and its body, whose members read the form they stand in and no other's. */
export function makeForm<
    Data extends Sent,
    Specs extends Record<string, KindSpec>,
    NavigateWith,
    Result = unknown,
    Sent extends FormValues = Data,
    Props = never,
>(
    { kinds, navigateOnSuccess, softCheck, revertToDefaultsOnError, member, inParts }:
        FormDeclaration<Specs, NavigateWith, Result>,
    body?: (members: FormMembers<Data, Specs, Result> & { Progress: ProgressOf }) => FormContent<Props>,
): FormParts<FormSide<Data, NavigateWith, Props>, FormCapability<Sent, Result>> {
    const OwnStoreContext = createContext<FormStore | null>(null)
    const OwnResultContext = createContext<LastSaved<Result>>({})
    const OwnStepsContext = createContext<Steps<Data, Result> | null>(null)
    const SubmittedForm = makeSubmittedForm<Data, NavigateWith, Result, Sent>({
        OwnResultContext, OwnStepsContext, navigateOnSuccess,
    })
    // A table left out is every kind, which is the default of `Specs`.
    const table = kinds ?? (everyKind as unknown as Kinds<Specs>)
    // The store holds values by path, which the compiler cannot follow to the schema's input.
    const Values = makeValues(OwnStoreContext) as ValuesOf<Data>
    const content = body?.({
        Field: makeField(OwnStoreContext, table),
        Show: makeShow(OwnStoreContext),
        List: makeList(OwnStoreContext),
        Values,
        Result: makeResult(OwnStoreContext, OwnResultContext),
        Step: makeStep(OwnStoreContext, OwnStepsContext),
        Submit: makeSubmit(OwnStoreContext),
        Progress: makeProgress(OwnStoreContext),
    })

    return { Mount }

    function Mount({ capability, side, values }: {
        capability: FormCapability<Sent, Result>,
        side: FormSide<Data, NavigateWith, Props>,
        values: BoundValues,
    }) {
        const given: { props?: Props } & PresentedProps = side
        const verdict = useVerdict(capability, values.authorizerData)
        const call = callOf(capability, values)
        const target = targetKeyOf([values.params, values.implementationParams])
        return <Presented
            key={target}
            verdict={verdict}
            editMode={given.editMode}
            fallback={given.fallback}
        >
            <DecidedForm {...side} call={call} target={target}>
                {typeof content === 'function' ? <ContentOf render={content} own={given.props} /> : content}
            </DecidedForm>
        </Presented>
    }

    function DecidedForm(props: DecidedFormProps<Data, NavigateWith, Result, Sent>) {
        const { call, autosave, refreshOnSuccess, title, className, children } = props
        const defaultValues = useMemo(
            () => (member ? { ...props.defaultValues, ...member } : props.defaultValues),
            [props.defaultValues],
        )
        const insideAnother = useContext(SubmitterContext)?.saves === 'WHEN_SUBMITTED'
        const autosaving = useAutosaving({ call, refreshOnSuccess })
        const [parts] = useState(() => inParts && keepingPart(inParts))
        const [store] = useState(() => createFormStore(
            // An owner may hold the data of a sub-contract's entry to more than the entry does, as a bio's length.
            values => (call.data === undefined ? [] : checkSent(call.data, parts, values)),
            defaultValues,
            autosave ? autosaving : undefined,
            softCheck && {
                keys: softCheck.reads,
                issues: (values, startedFrom) => softIssuesOf(
                    softCheck,
                    leftBySave(call.data, values, startedFrom, softCheck.reads),
                ),
                settle: (sent, before) => leftBySave(call.data, sent, before, softCheck.reads),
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
                : <SubmittedForm {...props} {...form} parts={parts} defaultValues={defaultValues} />}
        </OwnStoreContext.Provider>
    }
}

/** `member` is the one the form sends, of a union that its schema takes. */
type FormDeclaration<Specs extends Record<string, KindSpec>, NavigateWith, Result> = {
    kinds?: Kinds<Specs>,
    navigateOnSuccess?: NavigateOnSuccess<NavigateWith, Result>,
    softCheck?: AnySoftCheck,
    revertToDefaultsOnError?: boolean,
    member?: FormValues,
    inParts?: AnyInParts,
}

export type FormContent<Props> = ReactNode | ((props: Props) => ReactNode)

function ContentOf<Props>({ render, own }: { render: (props: Props) => ReactNode, own: Props | undefined }) {
    if (own === undefined) throw new Error('A form that takes props of its own was mounted without them.')
    return render(own)
}

function makeResult<Result>(
    OwnStoreContext: Context<FormStore | null>,
    OwnResultContext: Context<LastSaved<Result>>,
): ResultShownOf<Result> {
    return function Result({ children }) {
        const insideForm = useContext(OwnStoreContext) !== null
        const lastSaved = useContext(OwnResultContext)
        if (!insideForm) throw new Error('What a form\'s action gave is read outside that form.')
        return children(lastSaved.result)
    }
}

function makeProgress(OwnStoreContext: Context<FormStore | null>): ProgressOf {
    return function Progress({ children }) {
        const store = useOwnStore(OwnStoreContext, 'The progress of a form')
        const sent = useReading(store.subscribeToForm, store.partsSent)
        return sent === undefined ? null : children(sent)
    }
}

/** Given undefined until a submit has succeeded. It shows what came back, and runs no effect on it. */
type ResultShownOf<Result> = (props: { children: (result: Result | undefined) => ReactNode }) => ReactNode

/** Renders only while a list is sent in parts. */
export type ProgressOf = (props: { children: (sent: PartsSent) => ReactNode }) => ReactNode

export type FormMembers<Data, Specs extends Record<string, KindSpec>, Result> = {
    Field: FieldOf<Data, Specs>,
    Show: ShowOf<Data>,
    List: ListOf<Data>,
    Values: ValuesOf<Data>,
    Result: ResultShownOf<Result>,
    Step: StepOf<Data, Result>,
    Submit: SubmitOf<Data>,
}

/** By value, whatever the order of the keys, so params a page builds anew at each render keep the form. */
export function targetKeyOf(target: unknown[]) {
    return JSON.stringify(target, (_, value: unknown) => (
        typeof value === 'object' && value !== null && !Array.isArray(value)
            ? Object.fromEntries(Object.entries(value).sort(([one], [other]) => (one < other ? -1 : 1)))
            : value
    ))
}

export type FormSide<Data, NavigateWith, Props, PartedName = never> =
    & ParamsInput<never>
    & FormProps<Data, NavigateWith>
    & InputPart<'props', Props, [Props] extends [never] ? true : false>
    & ([PartedName] extends [never] ? unknown : { autosave?: false })

type FormCapability<Sent, Result> = CallableCapability<unknown, Sent, AnyEntryAuthorizer, unknown, Result>
