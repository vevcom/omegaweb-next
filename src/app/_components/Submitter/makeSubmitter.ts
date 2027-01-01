'use client'
import { makeForm } from '@/components/Form/MakeForm'
import { after } from '@/lib/capabilities/bound'
import type { CapabilityNeeds, ContractSubmitter } from '@/components/Submitter/types'
import type { FormContent, FormMembers, FormSide, ProgressOf } from '@/components/Form/MakeForm'
import type { FormValues } from '@/components/Form/formStore'
import type { KindSpec, Kinds, SpecsOf } from '@/components/Form/Kinds/kind'
import type { kinds as everyKind } from '@/components/Form/Kinds/kinds'
import type { CallableCapability } from '@/hooks/capabilities/decidedCapability'
import type { Bound, SubmitterWhat } from '@/lib/capabilities/boundTypes'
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
): Bound<
    SubmitterWhat<FormSide<FormDataOf<Data, Member>, NavigateWith, Props, PartedName>, ImplementingNothing>,
    CapabilityNeeds<Params, EntryAuthorizer, ImplementationParams>
> {
    const { capability, softCheck, ...declared } = config
    const form = makeForm<FormDataOf<Data, Member>, Specs, NavigateWith, Result, Data, Props>(
        { ...declared, softCheck: softCheck?.softCheck },
        body,
    )
    return after(capability, { form })
}

/** The form of a sub-service, which knows no owner. It is made once, here, and given its capability where it is mounted. */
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
    return makeForm<SubEntryDataOf<SubEntry>, Specs, NavigateWith, ResultOf<SubEntry>, SubEntryDataOf<SubEntry>, Props>(
        { kinds, navigateOnSuccess, revertToDefaultsOnError },
        body,
    )
}

/**
 * A body that is a function takes the form's own values, so one that takes none is refused: such a form's body
 * is its content, and what of it needs a hook is a component the content renders.
 */
type BodyOfNoProps<Props> = [Props] extends [never] ? (members: never) => ReactNode : unknown

type FormBody<Data, Specs extends Record<string, KindSpec>, Result, Props, PartedName = never> =
    (members: FormMembers<Data, Specs, Result> & PartsMembers<PartedName>) => FormContent<Props>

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

/** The list under `name` is sent in the parts `partsOf` splits it into, a call for each, beside the other values. */
type InParts<Data, Name extends ListNameOf<Data>> = {
    name: Name,
    partsOf: (list: ItemOf<Data[Name]>[]) => ItemOf<Data[Name]>[][],
}

type ItemOf<List> = List extends readonly (infer Item)[] ? Item : never

type ListNameOf<Data> = {
    [Name in keyof Data & string]: Data[Name] extends readonly unknown[] ? Name : never
}[keyof Data & string]

/** The input of a helper a body is split into: `<Helper members={members} props={props} />`. */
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

type SpecsOfConfig<Config> = Config extends { kinds: Kinds<infer Specs> } ? Specs : SpecsOf<typeof everyKind>

type MemberOfConfig<Config> = Config extends { member: infer Member } ? Member : never

type CapabilityDataOf<Capability> = Capability extends { readonly data: z.ZodType<unknown, z.ZodTypeDef, infer Data> }
    ? Data
    : never

type CapabilityResultOf<Capability> =
    Capability extends { readonly action: (...input: never[]) => Promise<ActionReturn<infer Result>> } ? Result : never

type SubEntryDataOf<SubEntry extends AnySubContractEntry> =
    SubEntry['data'] extends z.ZodTypeAny ? z.input<SubEntry['data']> : never

/** A key and a literal that tell the members of a union apart, as `{ type: 'COMMITTEE' }`. */
type MemberOf<Data> = [IsUnion<Data>] extends [true]
    ? { [Key in keyof Data]: Data extends unknown ? Discriminated<Key, Data[Key]> : never }[keyof Data]
    : never

type Discriminated<Key extends PropertyKey, Value> = Value extends string | number | boolean
    ? string extends Value ? never : number extends Value ? never : boolean extends Value ? never : Record<Key, Value>
    : never

/** The discriminator and nothing beside it, since every key of `member` is sent with every submit. */
type OneKey<Member> = [IsUnion<keyof Member>] extends [true] ? never : unknown

type IsUnion<Data, Whole = Data> = Data extends unknown ? [Whole] extends [Data] ? false : true : never

type FormDataOf<Data, Member> = [Member] extends [never] ? Data : Extract<Data, Member>

/** Refuses a check that reads a name the form lacks, or takes less than the form holds under it. */
type SoftCheckedCapability<Data, SoftInput> =
    & { readonly softCheck: SoftCheck<SoftInput> }
    & ([Exclude<keyof SoftInput, keyof Data>] extends [never]
        ? [Pick<Data, keyof SoftInput & keyof Data>] extends [SoftInput] ? unknown : never
        : never)

type PartsMembers<PartedName> = [PartedName] extends [never] ? unknown : { Progress: ProgressOf }
