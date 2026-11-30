'use client'
import { makeForm, targetKeyOf } from './Submitter'
import { useSubmission } from '@/hooks/useCapability'
import { createContext, useContext } from 'react'
import type { FieldOf } from './Field'
import type { FormValues } from './formStore'
import type { KindSpec, Kinds, SpecsOf } from './Kinds/kind'
import type { kinds as everyKind } from './Kinds/kinds'
import type { ListOf } from './List'
import type { ShowOf, ValuesOf } from './Show'
import type { FormProps, UseResultOf } from './Submitter'
import type {
    AuthorizerDataInput,
    DecidedCapability,
    ImplementationParamsInput,
    ImplementedCapability,
    ParamsInput,
} from '@/hooks/useCapability'
import type { AppHref } from '@/lib/sites/href'
import type { AnySubContractEntry, ResultOf, Rule, RuleData } from '@/services/serviceContract'
import type { ReactNode } from 'react'
import type { z } from 'zod'

/**
 * Binds an entry of a sub-contract to a form, in the UI of a sub-service, which knows no owner. It
 * gives what `Form.Submitter` gives, typed from the entry alone, so what the action gave is what
 * the entry says its operation returns, and unknown where it says nothing. The sub-submitter is the form as
 * the sub-service sees it: it takes the entry's params and the form's own props, and holds the
 * fields. `SubSubmitter.implement(capability)` gives an owner's submitter, given the capability of
 * the owner's implementation of the entry, as a sub-operation is implemented. It takes the
 * implementation params and the rule's data, renders no form, and submits for the sub-submitters
 * under it. A sub-submitter throws without one of its own submitters above it, and takes the
 * nearest.
 */
export function makeSubSubmitter<
    SubEntry extends AnySubContractEntry,
    Specs extends Record<string, KindSpec> = SpecsOf<typeof everyKind>,
    NavigateWith = never,
>({
    subContract,
    kinds,
    navigateOnSuccess,
}: {
    subContract: SubEntry,
    kinds?: Kinds<Specs>,
    navigateOnSuccess?: (saved: FormValues, navigateWith: NavigateWith, result: ResultOf<SubEntry>) => AppHref | null,
}): [
    SubSubmitter<SubEntry, NavigateWith>,
    FieldOf<DataOf<SubEntry>, Specs>,
    ShowOf<DataOf<SubEntry>>,
    ListOf<DataOf<SubEntry>>,
    ValuesOf<DataOf<SubEntry>>,
    UseResultOf<ResultOf<SubEntry>>,
] {
    const [DecidedForm, ...members] = makeForm<DataOf<SubEntry>, Specs, NavigateWith, ResultOf<SubEntry>>({
        dataSchema: subContract.data,
        kinds,
        navigateOnSuccess,
    })
    // One context for each call, which the submitters its `implement` gives provide and its sub-submitter reads.
    const OwnSubmissionContext = createContext<Submission<SubEntry> | null>(null)

    return [Object.assign(SubSubmitter, { implement }), ...members]

    function SubSubmitter(props: SubSubmitterProps<SubEntry, NavigateWith>) {
        const submission = useContext(OwnSubmissionContext)
        if (!submission) {
            throw new Error(`The sub-submitter of ${subContract.name} has no submitter of an owner above it. `
                + 'Wrap it in the submitter an owner makes with its implement.')
        }
        const given: { params?: ParamsOf<SubEntry>, children?: ReactNode } = props
        return <DecidedForm key={targetKeyOf([given.params])} {...props} decided={submission(given.params)} />
    }

    function implement<EntryRule extends Rule, ImplementationParams = never>(
        capability: ImplementedCapability<SubEntry, EntryRule, ImplementationParams>,
    ) {
        return function Submitter(props: OwnerSubmitterProps<EntryRule, ImplementationParams>) {
            const given: {
                implementationParams?: ImplementationParams,
                authorizerData?: RuleData<EntryRule>,
                children?: ReactNode,
            } = props
            const submission = useSubmission<
                ParamsOf<SubEntry>,
                DataOf<SubEntry>,
                EntryRule,
                ImplementationParams,
                ResultOf<SubEntry>
            >(
                capability,
                given,
            )
            return <OwnSubmissionContext.Provider key={targetKeyOf([given.implementationParams])} value={submission}>
                {given.children}
            </OwnSubmissionContext.Provider>
        }
    }
}

/** The form of the sub-service, which is a component, with what makes an owner's submitter that submits for it. */
type SubSubmitter<SubEntry extends AnySubContractEntry, NavigateWith> =
    & ((props: SubSubmitterProps<SubEntry, NavigateWith>) => ReactNode)
    & {
        implement: <EntryRule extends Rule, ImplementationParams = never>(
            capability: ImplementedCapability<SubEntry, EntryRule, ImplementationParams>,
        ) => (props: OwnerSubmitterProps<EntryRule, ImplementationParams>) => ReactNode,
    }

/** The owner's are given to the owner's submitter. */
type SubSubmitterProps<SubEntry extends AnySubContractEntry, NavigateWith> =
    & ParamsInput<ParamsOf<SubEntry>>
    & FormProps<DataOf<SubEntry>, NavigateWith>
    & { implementationParams?: undefined, authorizerData?: undefined, capability?: undefined }

type OwnerSubmitterProps<EntryRule extends Rule, ImplementationParams> =
    & ImplementationParamsInput<ImplementationParams>
    & AuthorizerDataInput<EntryRule>
    & { children?: ReactNode }

type Submission<SubEntry extends AnySubContractEntry> =
    (params: ParamsOf<SubEntry> | undefined) => DecidedCapability<DataOf<SubEntry>, ResultOf<SubEntry>>

type ParamsOf<SubEntry extends AnySubContractEntry> =
    SubEntry['params'] extends z.ZodTypeAny ? z.input<SubEntry['params']> : never

type DataOf<SubEntry extends AnySubContractEntry> =
    SubEntry['data'] extends z.ZodTypeAny ? z.input<SubEntry['data']> : never
