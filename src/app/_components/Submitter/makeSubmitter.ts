'use client'
import { formParts, makeForm } from '@/components/Form/MakeForm'
import type { CapabilityNeeds, CapabilitySubmitter, ContractSubmitter } from '@/components/Submitter/bound'
import type { FormMembers, FormSide, ProgressOf } from '@/components/Form/MakeForm'
import type { FormValues } from '@/components/Form/formStore'
import type { KindSpec, Kinds, SpecsOf } from '@/components/Form/Kinds/kind'
import type { kinds as everyKind } from '@/components/Form/Kinds/kinds'
import type { CallableCapability } from '@/hooks/capabilities/decidedCapability'
import type { SubmitterWhat } from '@/lib/capabilities/bound'
import type { ActionReturn } from '@/services/actionTypes'
import type { AppHref } from '@/lib/sites/href'
import type {
    AnyEntryAuthorizer,
    AnySubContractEntry,
    ImplementationOf,
    ImplementingNothing,
    ResultOf,
} from '@/services/serviceContract'
import type { SoftCheck } from '@/services/softCheck'
import type { ReactNode } from 'react'
import type { z } from 'zod'

/**
 * A form declared with its body and its capability, which is its submitter: `Submitter.bind` gives it its params,
 * implementation params and authorizer data, and `Form.Form` mounts it once nothing is left to bind.
 */
export function makeSubmitter<
    Params = never,
    Data extends FormValues = never,
    EntryAuthorizer extends AnyEntryAuthorizer = AnyEntryAuthorizer,
    ImplementationParams = never,
    Specs extends Record<string, KindSpec> = SpecsOf<typeof everyKind>,
    NavigateWith = undefined,
    Result = unknown,
    SoftInput = never,
    Member extends MemberOf<Data> = never,
    Props = never,
    PartedName extends ListNameOf<FormDataOf<Data, Member>> = never,
>(
    config: SubmitterConfig<
        Params, Data, EntryAuthorizer, ImplementationParams, Specs, NavigateWith, Result, SoftInput, Member, PartedName
    >,
    body?: FormBody<FormDataOf<Data, Member>, Specs, Result, Props, PartedName> & BodyOfNoProps<Props>,
): CapabilitySubmitter<
    SubmitterWhat<FormSide<FormDataOf<Data, Member>, NavigateWith, Props, PartedName>, ImplementingNothing>,
    CapabilityNeeds<Params, EntryAuthorizer, ImplementationParams>
> {
    const { capability, kinds, navigateOnSuccess, softCheck, revertToDefaultsOnError, member, inParts } = config
    const { DecidedForm, ...members } = makeForm<FormDataOf<Data, Member>, Specs, NavigateWith, Result, Data>({
        kinds,
        navigateOnSuccess,
        softCheck: softCheck?.softCheck,
        revertToDefaultsOnError,
        member,
        inParts,
    })
    return { form: formParts(DecidedForm, body?.(members)), capability }
}

/**
 * A form of an entry of a sub-contract declared with its body, in the UI of a sub-service, which knows no owner.
 * What it gives holds the form's parts, made once, here, and given the capability where they are mounted, so
 * `Submitter.setCapability` makes no component.
 */
export function makeContractSubmitter<
    SubEntry extends AnySubContractEntry,
    Specs extends Record<string, KindSpec> = SpecsOf<typeof everyKind>,
    NavigateWith = undefined,
    Props = never,
>(
    { kinds, navigateOnSuccess, revertToDefaultsOnError }: {
        /** Gives the form its types alone: its values are checked with the schema of the owner's capability. */
        entry: SubEntry,
        kinds?: Kinds<Specs>,
        navigateOnSuccess?: (saved: FormValues, navigateWith: NavigateWith, result: ResultOf<SubEntry>) => AppHref | null,
        revertToDefaultsOnError?: boolean,
    },
    body?: FormBody<SubEntryDataOf<SubEntry>, Specs, ResultOf<SubEntry>, Props> & BodyOfNoProps<Props>,
): ContractSubmitter<
    ImplementationOf<SubEntry>,
    SubmitterWhat<FormSide<SubEntryDataOf<SubEntry>, NavigateWith, Props>, ImplementationOf<SubEntry>>
> {
    const { DecidedForm, ...members } = makeForm<SubEntryDataOf<SubEntry>, Specs, NavigateWith, ResultOf<SubEntry>>({
        kinds,
        navigateOnSuccess,
        revertToDefaultsOnError,
    })
    return formParts<
        ParamsOf<SubEntry>,
        SubEntryDataOf<SubEntry>,
        NavigateWith,
        ResultOf<SubEntry>,
        SubEntryDataOf<SubEntry>,
        Props
    >(
        DecidedForm,
        body?.(members),
    )
}

/**
 * A body that is a function takes the form's own values, so one that takes none is refused: such a form's body
 * is its content, and what of it needs a hook is a component the content renders.
 */
type BodyOfNoProps<Props> = [Props] extends [never] ? (members: never) => ReactNode : unknown

/** The body of a declared form: what it renders, given its members, or a function of the form's own values. */
type FormBody<Data, Specs extends Record<string, KindSpec>, Result, Props, PartedName = never> =
    (members: FormMembers<Data, Specs, Result> & PartsMembers<PartedName>) => ReactNode | ((props: Props) => ReactNode)

/** What `Submitter.fromCapability` is given beside its body: the capability and what is given beside it. */
type SubmitterConfig<
    Params,
    Data extends FormValues,
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImplementationParams,
    Specs extends Record<string, KindSpec>,
    NavigateWith,
    Result,
    SoftInput,
    Member extends MemberOf<Data>,
    PartedName extends ListNameOf<FormDataOf<Data, Member>>,
> = {
    capability: CallableCapability<Params, Data, EntryAuthorizer, ImplementationParams, Result>,
    kinds?: Kinds<Specs>,
    navigateOnSuccess?: (saved: FormValues, navigateWith: NavigateWith, result: Result) => AppHref | null,
    softCheck?: SoftCheckedCapability<FormDataOf<Data, Member>, SoftInput>,
    member?: Member & OneKey<Member>,
    inParts?: InParts<FormDataOf<Data, Member>, PartedName>,
    /** Not with `inParts`, since the parts saved before a refused one cannot be put back. */
    revertToDefaultsOnError?: [PartedName] extends [never] ? boolean : undefined,
}

/**
 * A list of the data sent in parts, one call of the action for each: `name` is the key that holds it, and `partsOf`
 * splits it into the parts, sent one by one in their order, each with the other values as they are.
 */
type InParts<Data, Name extends ListNameOf<Data>> = {
    name: Name,
    partsOf: (list: ItemOf<Data[Name]>[]) => ItemOf<Data[Name]>[][],
}

type ItemOf<List> = List extends readonly (infer Item)[] ? Item : never

/** The keys of the data whose value is a list. */
type ListNameOf<Data> = {
    [Name in keyof Data & string]: Data[Name] extends readonly unknown[] ? Name : never
}[keyof Data & string]

/**
 * What the body of the form of a config is given, its members and its own values, as one object, for the
 * helpers a body is split into: `<Helper members={members} props={props} />`. The config is that of either
 * constructor, declared apart from the call so both can name it.
 */
export type BodyOf<Config, Props = never> = { members: MembersOf<Config>, props: Props }

type MembersOf<Config> = Config extends { entry: infer SubEntry extends AnySubContractEntry }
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

/**
 * A key of every member of a union of objects with a literal one member holds there, as
 * `{ type: 'COMMITTEE' }`. Nothing for a schema of one object.
 */
type MemberOf<Data> = [IsUnion<Data>] extends [true]
    ? { [Key in keyof Data]: Data extends unknown ? Discriminated<Key, Data[Key]> : never }[keyof Data]
    : never

type Discriminated<Key extends PropertyKey, Value> = Value extends string | number | boolean
    ? string extends Value ? never : number extends Value ? never : boolean extends Value ? never : Record<Key, Value>
    : never

/** The discriminator and nothing beside it, since every key of `member` is sent with every submit. */
type OneKey<Member> = [IsUnion<keyof Member>] extends [true] ? never : unknown

type IsUnion<Data, Whole = Data> = Data extends unknown ? [Whole] extends [Data] ? false : true : never

/** What the form holds and sends: the member it is of, or the whole input of the schema without one. */
type FormDataOf<Data, Member> = [Member] extends [never] ? Data : Extract<Data, Member>

/**
 * The capability of an operation whose entry has a soft check that reads names of this form, each
 * taking what the form holds there. A capability with no soft check is refused, and so is one
 * whose check reads a name the form lacks or takes less than the form holds under it.
 */
type SoftCheckedCapability<Data, SoftInput> =
    & { readonly softCheck: SoftCheck<SoftInput> }
    & ([Exclude<keyof SoftInput, keyof Data>] extends [never]
        ? [Pick<Data, keyof SoftInput & keyof Data>] extends [SoftInput] ? unknown : never
        : never)

/** The member of a form that sends a list in parts, and none of another. */
type PartsMembers<PartedName> = [PartedName] extends [never] ? unknown : { Progress: ProgressOf }

type ParamsOf<SubEntry extends AnySubContractEntry> =
    SubEntry['params'] extends z.ZodTypeAny ? z.input<SubEntry['params']> : never
