'use client'
import { AllowedContent, EditableContent, Presented } from './EditMode'
import { makeForm, targetKeyOf } from './Submitter'
import { useSubmission, useVerdict } from '@/hooks/useCapability'
import type { AllowedProps, EditableProps, PresentedProps } from './EditMode'
import type { FormValues } from './formStore'
import type { KindSpec, Kinds, SpecsOf } from './Kinds/kind'
import type { kinds as everyKind } from './Kinds/kinds'
import type {
    DecidedFormProps,
    FormDataOf,
    FormMembers,
    FormProps,
    MemberOf,
    OneKey,
    SoftCheckedCapability,
} from './Submitter'
import type { CallableCapability, InputPart, ParamsInput } from '@/hooks/useCapability'
import type { AppHref } from '@/lib/sites/href'
import type { ActionReturn } from '@/services/actionTypes'
import type { AnySubContractEntry, ResultOf, Rule, RuleData } from '@/services/serviceContract'
import type { ReactNode } from 'react'
import type { z } from 'zod'

/**
 * Binds a capability to a form declared with its body. The config is what `Form.Submitter` takes. The body is
 * given the form's members, `Field`, `Show`, `List`, `Values`, `Result` and `Step`, which exist nowhere else,
 * and gives what the form holds: for a form with no values of its own the content itself, and for one with
 * them a function of those values, its `props`, which is rendered as a component inside the form. The body is
 * called once, here, and a form with no fields has none. What is given back is a submitter, which is no
 * component: `Form.Form` mounts it, and `Form.Editable` and `Form.Allowed` are its gates, each given the
 * params, the implementation params and the rule's data as the capability needs them.
 */
export function makeNewSubmitter<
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
    {
        capability,
        kinds,
        navigateOnSuccess,
        softCheck,
        revertToDefaultsOnError,
        member,
    }: SubmitterConfig<Params, Data, EntryRule, ImplementationParams, Specs, NavigateWith, Result, SoftInput, Member>,
    body?: FormBody<FormDataOf<Data, Member>, Specs, Result, Props> & BodyOfNoProps<Props>,
): PlainSubmitter<Params, FormDataOf<Data, Member>, EntryRule, ImplementationParams, NavigateWith, Props> {
    const { DecidedForm, ...members } = makeForm<FormDataOf<Data, Member>, Specs, NavigateWith, Result, Data>({
        dataSchema: capability.data,
        kinds,
        navigateOnSuccess,
        softCheck: softCheck?.softCheck,
        revertToDefaultsOnError,
        member,
    })
    return submitterOfForm(capability, DecidedForm, body?.(members))
}

/**
 * The submitter of a capability around a form whose body is written already, as a plain form's is and an owner's
 * of a sub-service's form. Its form is made anew when its params or implementation params change, compared by
 * value, and keeps what it holds when the rule's data or its own values change.
 */
export function submitterOfForm<
    Params,
    Data,
    EntryRule extends Rule,
    ImplementationParams,
    NavigateWith,
    Result,
    Sent,
    Props,
>(
    capability: CallableCapability<Params, Sent, EntryRule, ImplementationParams, Result>,
    DecidedForm: (props: DecidedFormProps<Data, NavigateWith, Result, Sent>) => ReactNode,
    body: ReactNode | ((props: Props) => ReactNode),
): Submitter<FormSide<Params, Data, NavigateWith, Props>, OwnerValues<EntryRule, ImplementationParams>> {
    return { Mount, Editable, Allowed }

    function Mount({ side, owner }: {
        side: FormSide<Params, Data, NavigateWith, Props>,
        owner: OwnerValues<EntryRule, ImplementationParams>,
    }) {
        const given: { params?: Params, props?: Props } & PresentedProps = side
        const decided = useSubmission(capability, owner).decide(given.params)
        return <Presented
            key={targetKeyOf([given.params, owner.implementationParams])}
            verdict={decided}
            editMode={given.editMode}
            fallback={given.fallback}
        >
            <DecidedForm {...side} decided={decided}>
                {typeof body === 'function' ? <Body render={body} own={given.props} /> : body}
            </DecidedForm>
        </Presented>
    }

    function Editable({ gate, owner }: { gate: EditableProps, owner: OwnerValues<EntryRule, ImplementationParams> }) {
        return <EditableContent {...gate} verdict={useVerdict(capability, owner.authorizerData)} />
    }

    function Allowed({ gate, owner }: { gate: AllowedProps, owner: OwnerValues<EntryRule, ImplementationParams> }) {
        return <AllowedContent {...gate} verdict={useVerdict(capability, owner.authorizerData)} />
    }
}

/**
 * A submitter, which is no component: what `Form.Form`, `Form.Editable` and `Form.Allowed` render of it, given
 * what the form takes of itself, `Side`, and its owner's values, `Owner`.
 */
export type Submitter<Side, Owner> = {
    Mount: (props: { side: Side, owner: Owner }) => ReactNode,
    Editable: (props: { gate: EditableProps, owner: Owner }) => ReactNode,
    Allowed: (props: { gate: AllowedProps, owner: Owner }) => ReactNode,
}

/** The submitter of a plain form, whose owner's values, when its capability needs them, are given at the tag. */
type PlainSubmitter<Params, Data, EntryRule extends Rule, ImplementationParams, NavigateWith, Props> =
    Submitter<FormSide<Params, Data, NavigateWith, Props>, OwnerValues<EntryRule, ImplementationParams>>

/** What a form takes of itself, and not of an owner: its params, the form's props and its own values. */
export type FormSide<Params, Data, NavigateWith, Props> =
    & ParamsInput<Params>
    & FormProps<Data, NavigateWith>
    & InputPart<'props', Props, [Props] extends [never] ? true : false>

/** What an owner gives a submitter, as the code that reads it sees it. */
export type OwnerValues<EntryRule extends Rule, ImplementationParams> = {
    implementationParams?: ImplementationParams,
    authorizerData?: RuleData<EntryRule>,
}

/**
 * A body that is a function takes the form's own values, so one that takes none is refused: such a form's body
 * is its content, and what of it needs a hook is a component the content renders.
 */
export type BodyOfNoProps<Props> = [Props] extends [never] ? (members: never) => ReactNode : unknown

/** The body of a declared form: what it renders, given its members, or a function of the form's own values. */
export type FormBody<Data, Specs extends Record<string, KindSpec>, Result, Props> =
    (members: FormMembers<Data, Specs, Result>) => ReactNode | ((props: Props) => ReactNode)

type SubmitterConfig<
    Params,
    Data extends FormValues,
    EntryRule extends Rule,
    ImplementationParams,
    Specs extends Record<string, KindSpec>,
    NavigateWith,
    Result,
    SoftInput,
    Member extends MemberOf<Data>,
> = {
    capability: CallableCapability<Params, Data, EntryRule, ImplementationParams, Result>,
    kinds?: Kinds<Specs>,
    navigateOnSuccess?: (saved: FormValues, navigateWith: NavigateWith, result: Result) => AppHref | null,
    softCheck?: SoftCheckedCapability<FormDataOf<Data, Member>, SoftInput>,
    revertToDefaultsOnError?: boolean,
    member?: Member & OneKey<Member>,
}

/**
 * What the body of the form of a config is given, its members and its own values, as one object, for the
 * helpers a body is split into: `<Helper members={members} props={props} />`. The config is a plain form's or a
 * sub-service's form's, declared apart from the call so both can name it.
 */
export type BodyOf<Config, Props = never> = { members: MembersOf<Config>, props: Props }

type MembersOf<Config> = Config extends { subContract: infer SubEntry extends AnySubContractEntry }
    ? FormMembers<SubEntryDataOf<SubEntry>, SpecsOfConfig<Config>, ResultOf<SubEntry>>
    : Config extends { capability: infer Capability }
        ? FormMembers<
            FormDataOf<CapabilityDataOf<Capability>, MemberOfConfig<Config>>,
            SpecsOfConfig<Config>,
            CapabilityResultOf<Capability>
        >
        : never

/** The kinds a config binds, which are every kind when it names none. */
type SpecsOfConfig<Config> = Config extends { kinds: Kinds<infer Specs> } ? Specs : SpecsOf<typeof everyKind>

type MemberOfConfig<Config> = Config extends { member: infer Member } ? Member : never

type CapabilityDataOf<Capability> = Capability extends { readonly data: z.ZodType<unknown, z.ZodTypeDef, infer Data> }
    ? Data
    : never

type CapabilityResultOf<Capability> =
    Capability extends { readonly action: (...input: never[]) => Promise<ActionReturn<infer Result>> } ? Result : never

type SubEntryDataOf<SubEntry extends AnySubContractEntry> =
    SubEntry['data'] extends z.ZodTypeAny ? z.input<SubEntry['data']> : never

/** The body of a form that takes values of its own, which the compiler holds every mount to give. */
function Body<Props>({ render, own }: { render: (props: Props) => ReactNode, own: Props | undefined }) {
    if (own === undefined) throw new Error('A form that takes props of its own was mounted without them.')
    return render(own)
}
