'use client'
import { makeForm, submitterOfForm } from './Submitter'
import type { FormValues } from './formStore'
import type { KindSpec, Kinds, SpecsOf } from './Kinds/kind'
import type { kinds as everyKind } from './Kinds/kinds'
import type { BodyOfNoProps, FormBody, FormSide, OwnerValues, Submitter } from './Submitter'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { AppHref } from '@/lib/sites/href'
import type { AnySubContractEntry, ResultOf, Rule } from '@/services/serviceContract'
import type { z } from 'zod'

/**
 * Binds an entry of a sub-contract to a form declared with its body, in the UI of a sub-service, which knows no
 * owner. Its config is the entry and what of `Form.Submitter`'s config a sub-service's form takes, and the body
 * is as `Form.Submitter` takes it, typed from the entry alone. It gives no submitter: an owner's
 * `implement(capability)`, given the capability of the owner's implementation of the entry, gives the owner's
 * submitter of the form, which `Form.Form` mounts as it mounts a plain form's.
 */
export function makeSubSubmitter<
    SubEntry extends AnySubContractEntry,
    Specs extends Record<string, KindSpec> = SpecsOf<typeof everyKind>,
    NavigateWith = never,
    Props = never,
>(
    {
        subContract,
        kinds,
        navigateOnSuccess,
        revertToDefaultsOnError,
    }: {
        subContract: SubEntry,
        kinds?: Kinds<Specs>,
        navigateOnSuccess?: (saved: FormValues, navigateWith: NavigateWith, result: ResultOf<SubEntry>) => AppHref | null,
        revertToDefaultsOnError?: boolean,
    },
    body?: FormBody<DataOf<SubEntry>, Specs, ResultOf<SubEntry>, Props> & BodyOfNoProps<Props>,
) {
    const { DecidedForm, ...members } = makeForm<DataOf<SubEntry>, Specs, NavigateWith, ResultOf<SubEntry>>({
        dataSchema: subContract.data,
        kinds,
        navigateOnSuccess,
        revertToDefaultsOnError,
    })
    const written = body?.(members)

    return { implement }

    function implement<EntryRule extends Rule, ImplementationParams = never>(
        capability: ImplementedCapability<SubEntry, EntryRule, ImplementationParams>,
    ): ImplementedSubmitter<SubEntry, EntryRule, ImplementationParams, NavigateWith, Props> {
        return submitterOfForm<
            ParamsOf<SubEntry>,
            DataOf<SubEntry>,
            EntryRule,
            ImplementationParams,
            NavigateWith,
            ResultOf<SubEntry>,
            DataOf<SubEntry>,
            Props
        >(capability, DecidedForm, written)
    }
}

/** An owner's submitter of an entry of a sub-contract, which a sub-service's component asks for by this type. */
export type ImplementedSubmitter<
    SubEntry extends AnySubContractEntry,
    EntryRule extends Rule,
    ImplementationParams,
    NavigateWith = never,
    Props = never,
> = Submitter<
    FormSide<ParamsOf<SubEntry>, DataOf<SubEntry>, NavigateWith, Props>,
    OwnerValues<EntryRule, ImplementationParams>
>

type ParamsOf<SubEntry extends AnySubContractEntry> =
    SubEntry['params'] extends z.ZodTypeAny ? z.input<SubEntry['params']> : never

type DataOf<SubEntry extends AnySubContractEntry> =
    SubEntry['data'] extends z.ZodTypeAny ? z.input<SubEntry['data']> : never
