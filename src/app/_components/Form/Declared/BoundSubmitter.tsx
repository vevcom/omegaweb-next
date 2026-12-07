'use client'
import { AllowedContent, EditableContent, Presented } from './EditMode'
import { makeForm, targetKeyOf } from './Submitter'
import { useSubmission, useVerdict } from '@/hooks/useCapability'
import type { CapabilityNeeds, Submitter, SubSubmitter, SubmitterWhat } from './bound'
import type { AllowedProps, EditableProps, PresentedProps } from './EditMode'
import type { FormValues } from './formStore'
import type { KindSpec, Kinds, SpecsOf } from './Kinds/kind'
import type { kinds as everyKind } from './Kinds/kinds'
import type {
    BodyOfNoProps,
    DecidedFormProps,
    FormBody,
    FormDataOf,
    FormSide,
    MemberOf,
    SubmitterConfig,
} from './Submitter'
import type { CallableCapability } from '@/hooks/useCapability'
import type { AppHref } from '@/lib/sites/href'
import type {
    AnySubContractEntry,
    ImplementationOf,
    ImplementingNothing,
    ResultOf,
    Rule,
} from '@/services/serviceContract'
import type { ReactNode } from 'react'
import type { z } from 'zod'

/**
 * A plain form declared with its body and its capability, which is its submitter: `Form.bind` gives it its params,
 * implementation params and rule's data, and `Form.Form` mounts it once nothing is left to bind.
 */
export function makeBoundSubmitter<
    Params = never,
    Data extends FormValues = never,
    EntryRule extends Rule = Rule,
    ImplementationParams = never,
    Specs extends Record<string, KindSpec> = SpecsOf<typeof everyKind>,
    NavigateWith = never,
    Result = unknown,
    SoftInput = never,
    Member extends MemberOf<Data> = never,
    Props = never,
>(
    config: SubmitterConfig<Params, Data, EntryRule, ImplementationParams, Specs, NavigateWith, Result, SoftInput, Member>,
    body?: FormBody<FormDataOf<Data, Member>, Specs, Result, Props> & BodyOfNoProps<Props>,
): Submitter<
    SubmitterWhat<FormSide<never, FormDataOf<Data, Member>, NavigateWith, Props>, ImplementingNothing>,
    CapabilityNeeds<Params, EntryRule, ImplementationParams>
> {
    const { capability, kinds, navigateOnSuccess, softCheck, revertToDefaultsOnError, member } = config
    const { DecidedForm, ...members } = makeForm<FormDataOf<Data, Member>, Specs, NavigateWith, Result, Data>({
        dataSchema: capability.data,
        kinds,
        navigateOnSuccess,
        softCheck: softCheck?.softCheck,
        revertToDefaultsOnError,
        member,
    })
    return { form: formParts(DecidedForm, body?.(members)), capability }
}

/**
 * A form of an entry of a sub-contract declared with its body, in the UI of a sub-service, which knows no owner.
 * What it gives holds the form's parts, made once, here, and given the capability where they are mounted, so
 * `Form.implement` makes no component.
 */
export function makeBoundSubSubmitter<
    SubEntry extends AnySubContractEntry,
    Specs extends Record<string, KindSpec> = SpecsOf<typeof everyKind>,
    NavigateWith = never,
    Props = never,
>(
    { subContract, kinds, navigateOnSuccess, revertToDefaultsOnError }: {
        subContract: SubEntry,
        kinds?: Kinds<Specs>,
        navigateOnSuccess?: (saved: FormValues, navigateWith: NavigateWith, result: ResultOf<SubEntry>) => AppHref | null,
        revertToDefaultsOnError?: boolean,
    },
    body?: FormBody<DataOf<SubEntry>, Specs, ResultOf<SubEntry>, Props> & BodyOfNoProps<Props>,
): SubSubmitter<
    ImplementationOf<SubEntry>,
    SubmitterWhat<FormSide<never, DataOf<SubEntry>, NavigateWith, Props>, ImplementationOf<SubEntry>>
> {
    const { DecidedForm, ...members } = makeForm<DataOf<SubEntry>, Specs, NavigateWith, ResultOf<SubEntry>>({
        dataSchema: subContract.data,
        kinds,
        navigateOnSuccess,
        revertToDefaultsOnError,
    })
    return formParts<ParamsOf<SubEntry>, DataOf<SubEntry>, NavigateWith, ResultOf<SubEntry>, DataOf<SubEntry>, Props>(
        DecidedForm,
        body?.(members),
    )
}

/**
 * What `Form.Form` and the gates render of a form, each given the capability and the values bound to it. Its form
 * is made anew when its params or implementation params change, compared by value, and keeps what it holds when the
 * rule's data or its own values change.
 */
export type FormParts<Side, Capability, Owner> = {
    Mount: (props: { capability: Capability, side: Side, owner: Owner }) => ReactNode,
    Editable: (props: { capability: Capability, gate: EditableProps, owner: Owner }) => ReactNode,
    Allowed: (props: { capability: Capability, gate: AllowedProps, owner: Owner }) => ReactNode,
}

/** The owner's values as a form reads them: its rule and implementation params are the owner's, and not its own. */
type FormOwner<Params> = { params?: Params, implementationParams?: unknown, authorizerData?: unknown }

type FormCapability<Params, Sent, Result> = CallableCapability<Params, Sent, Rule, unknown, Result>

function formParts<Params, Data, NavigateWith, Result, Sent, Props>(
    DecidedForm: (props: DecidedFormProps<Data, NavigateWith, Result, Sent>) => ReactNode,
    body: ReactNode | ((props: Props) => ReactNode),
): FormParts<FormSide<never, Data, NavigateWith, Props>, FormCapability<Params, Sent, Result>, FormOwner<Params>> {
    return { Mount, Editable, Allowed }

    function Mount({ capability, side, owner }: {
        capability: FormCapability<Params, Sent, Result>,
        side: FormSide<never, Data, NavigateWith, Props>,
        owner: FormOwner<Params>,
    }) {
        const given: { props?: Props } & PresentedProps = side
        const decided = useSubmission(capability, owner).decide(owner.params)
        return <Presented
            key={targetKeyOf([owner.params, owner.implementationParams])}
            verdict={decided}
            editMode={given.editMode}
            fallback={given.fallback}
        >
            <DecidedForm {...side} decided={decided}>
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

type ParamsOf<SubEntry extends AnySubContractEntry> =
    SubEntry['params'] extends z.ZodTypeAny ? z.input<SubEntry['params']> : never

type DataOf<SubEntry extends AnySubContractEntry> =
    SubEntry['data'] extends z.ZodTypeAny ? z.input<SubEntry['data']> : never
