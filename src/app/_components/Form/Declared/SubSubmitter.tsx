'use client'
import { AllowedContent, EditableContent, Presented } from './EditMode'
import { submitterOfForm } from './NewSubmitter'
import { makeForm, targetKeyOf } from './Submitter'
import { useSubmission } from '@/hooks/useCapability'
import { createContext, useContext } from 'react'
import type { AllowedProps, EditableProps } from './EditMode'
import type { FormValues } from './formStore'
import type { KindSpec, Kinds, SpecsOf } from './Kinds/kind'
import type { kinds as everyKind } from './Kinds/kinds'
import type { BodyOfNoProps, FormBody, FormSide, OwnerValues, Submitter } from './NewSubmitter'
import type { FormMembers, FormProps } from './Submitter'
import type {
    AuthorizerDataInput,
    ImplementationParamsInput,
    ImplementedCapability,
    ParamsInput,
    Submission,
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
 * nearest. Its `Editable` is content shown as the sub-submitter's form is with `editMode`, and its
 * `Allowed` content shown to those the rule lets in, with no edit mode, each decided by the same
 * owner's submitter. The owner's submitter's own `Allowed` is the sub-submitter's `Allowed` inside it,
 * written once.
 */
export function makeSubSubmitter<
    SubEntry extends AnySubContractEntry,
    Specs extends Record<string, KindSpec> = SpecsOf<typeof everyKind>,
    NavigateWith = never,
>({
    subContract,
    kinds,
    navigateOnSuccess,
    revertToDefaultsOnError,
}: {
    subContract: SubEntry,
    kinds?: Kinds<Specs>,
    navigateOnSuccess?: (saved: FormValues, navigateWith: NavigateWith, result: ResultOf<SubEntry>) => AppHref | null,
    revertToDefaultsOnError?: boolean,
}):
    & {
        Submitter: SubSubmitter<SubEntry, NavigateWith>,
        Editable: (props: EditableProps) => ReactNode,
        Allowed: (props: AllowedProps) => ReactNode,
    }
    & FormMembers<DataOf<SubEntry>, Specs, ResultOf<SubEntry>> {
    const { DecidedForm, ...members } = makeForm<DataOf<SubEntry>, Specs, NavigateWith, ResultOf<SubEntry>>({
        dataSchema: subContract.data,
        kinds,
        navigateOnSuccess,
        revertToDefaultsOnError,
    })
    // One context for each call, which the submitters its `implement` gives provide and its sub-submitter reads.
    const OwnSubmissionContext = createContext<OwnSubmission<SubEntry> | null>(null)

    return { Submitter: Object.assign(SubSubmitter, { implement }), Editable, Allowed, ...members }

    function SubSubmitter(props: SubSubmitterProps<SubEntry, NavigateWith>) {
        const submission = useOwnSubmission('sub-submitter')
        const given: { params?: ParamsOf<SubEntry>, children?: ReactNode } = props
        const decided = submission.decide(given.params)
        return <Presented
            key={targetKeyOf([given.params])}
            verdict={decided}
            editMode={props.editMode}
            fallback={props.fallback}
        >
            <DecidedForm {...props} decided={decided} />
        </Presented>
    }

    function Editable(props: EditableProps) {
        return <EditableContent {...props} verdict={useOwnSubmission('Editable').verdict} />
    }

    function Allowed(props: AllowedProps) {
        return <AllowedContent {...props} verdict={useOwnSubmission('Allowed').verdict} />
    }

    function useOwnSubmission(what: string) {
        const submission = useContext(OwnSubmissionContext)
        if (!submission) {
            const [subService] = subContract.name.split('.')
            throw new Error(`The ${what} of ${subContract.name} has no submitter of an owner above it, so the `
                + `component of ${subService} that renders it, such as CmsParagraph for cmsParagraph, stands outside `
                + 'its owner\'s. Wrap that component in the submitter its owner makes with implement.')
        }
        return submission
    }

    function implement<EntryRule extends Rule, ImplementationParams = never>(
        capability: ImplementedCapability<SubEntry, EntryRule, ImplementationParams>,
    ): OwnerSubmitter<EntryRule, ImplementationParams> {
        return Object.assign(Submitter, { Allowed: OwnerAllowed })

        function Submitter(props: OwnerSubmitterProps<EntryRule, ImplementationParams>) {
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

        function OwnerAllowed(props: OwnerSubmitterProps<EntryRule, ImplementationParams> & AllowedProps) {
            return <Submitter {...props}>
                <Allowed fallback={props.fallback}>{props.children}</Allowed>
            </Submitter>
        }
    }
}

/**
 * Binds an entry of a sub-contract to a form declared with its body, in the UI of a sub-service, which knows no
 * owner. The config is what `Form.SubSubmitter` takes, and the body is as `Form.NewSubmitter` takes it, typed
 * from the entry alone. It gives no component and no submitter: an owner's `implement(capability)`, given the
 * capability of the owner's implementation of the entry, gives the owner's submitter of the form, which
 * `Form.Form` mounts as it mounts a plain form's. It is placed around nothing, and nothing is placed around it.
 */
export function makeNewSubSubmitter<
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

/** The form of the sub-service, which is a component, with what makes an owner's submitter that submits for it. */
type SubSubmitter<SubEntry extends AnySubContractEntry, NavigateWith> =
    & ((props: SubSubmitterProps<SubEntry, NavigateWith>) => ReactNode)
    & {
        implement: <EntryRule extends Rule, ImplementationParams = never>(
            capability: ImplementedCapability<SubEntry, EntryRule, ImplementationParams>,
        ) => OwnerSubmitter<EntryRule, ImplementationParams>,
    }

/**
 * The owner's submitter, with its `Allowed`: given what the owner's submitter is given, content shown to
 * those the owner's rule lets in, and `fallback` to the others, with no submitter written around it.
 */
type OwnerSubmitter<EntryRule extends Rule, ImplementationParams> =
    & ((props: OwnerSubmitterProps<EntryRule, ImplementationParams>) => ReactNode)
    & { Allowed: (props: OwnerSubmitterProps<EntryRule, ImplementationParams> & AllowedProps) => ReactNode }

/** The owner's are given to the owner's submitter. */
type SubSubmitterProps<SubEntry extends AnySubContractEntry, NavigateWith> =
    & ParamsInput<ParamsOf<SubEntry>>
    & FormProps<DataOf<SubEntry>, NavigateWith>
    & { implementationParams?: undefined, authorizerData?: undefined, capability?: undefined, children?: ReactNode }

type OwnerSubmitterProps<EntryRule extends Rule, ImplementationParams> =
    & ImplementationParamsInput<ImplementationParams>
    & AuthorizerDataInput<EntryRule>
    & { children?: ReactNode }

type OwnSubmission<SubEntry extends AnySubContractEntry> =
    Submission<ParamsOf<SubEntry>, DataOf<SubEntry>, ResultOf<SubEntry>>

type ParamsOf<SubEntry extends AnySubContractEntry> =
    SubEntry['params'] extends z.ZodTypeAny ? z.input<SubEntry['params']> : never

type DataOf<SubEntry extends AnySubContractEntry> =
    SubEntry['data'] extends z.ZodTypeAny ? z.input<SubEntry['data']> : never
