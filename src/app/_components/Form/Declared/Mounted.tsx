'use client'
import type { BoundSubmitters } from './boundSubmitters'
import type { AllowedProps, EditableProps } from './EditMode'
import type { OwnerValues, Submitter } from './NewSubmitter'
import type { AuthorizerDataInput, ImplementationParamsInput } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'

/**
 * `Form.Form`, which mounts a submitter: one with nothing bound, given its owner's values beside it as its
 * capability needs them, or one that `Form.boundSubmitters` bound with them, which is given neither. Beside them
 * it is given what the form takes of itself: its params, every prop of the form but its body, and the form's own
 * values as `props`.
 */
export function MountedForm<Side, EntryRule extends Rule, ImplementationParams>(
    props: Side & Given<Side, EntryRule, ImplementationParams>,
) {
    const { submitter: { Mount }, owner } = submitterOf<Side, EntryRule, ImplementationParams>(props)
    return <Mount side={props} owner={owner} />
}

/** `Form.Editable`, the content shown as the form of the submitter would be with `editMode`. */
export function MountedEditable<Side, EntryRule extends Rule, ImplementationParams>(
    props: EditableProps & Given<Side, EntryRule, ImplementationParams>,
) {
    const { submitter: { Editable }, owner } = submitterOf<Side, EntryRule, ImplementationParams>(props)
    return <Editable gate={props} owner={owner} />
}

/**
 * `Form.Allowed`, the content shown as the form of the submitter would be with no `editMode`. Given `anyOf`,
 * bound submitters in place of one, it is shown to those any of them lets in: each is the next one's
 * `fallback`, so the content stands in the gate of the first that lets the viewer in.
 */
export function MountedAllowed<Side, EntryRule extends Rule, ImplementationParams>(
    props: AllowedProps & (Given<Side, EntryRule, ImplementationParams> | AnyOf),
) {
    if (props.anyOf) {
        return props.anyOf.reduceRight<ReactNode>(
            (fallback, submitter) => <AnyAllowed submitter={submitter} fallback={fallback}>
                {props.children}
            </AnyAllowed>,
            props.fallback,
        )
    }
    const { submitter: { Allowed }, owner } = submitterOf<Side, EntryRule, ImplementationParams>(props)
    return <Allowed gate={props} owner={owner} />
}

/** One gate of `anyOf`. */
function AnyAllowed({ submitter, ...gate }: AllowedProps & { submitter: AnyBound }) {
    const { submitter: { Allowed }, owner } = boundSubmitterOf(submitter)
    return <Allowed gate={gate} owner={owner} />
}

/** The submitter, and the owner's values: bound to it already, or given beside it. */
type Given<Side, EntryRule extends Rule, ImplementationParams> =
    | {
        submitter: BoundSubmitters<OwnSubmitter<Side, EntryRule, ImplementationParams>>,
        implementationParams?: undefined,
        authorizerData?: undefined,
        anyOf?: undefined,
    }
    | (
        & { submitter: OwnSubmitter<Side, EntryRule, ImplementationParams>, anyOf?: undefined }
        & ImplementationParamsInput<ImplementationParams>
        & AuthorizerDataInput<EntryRule>
    )

type OwnSubmitter<Side, EntryRule extends Rule, ImplementationParams> =
    Submitter<Side, OwnerValues<EntryRule, ImplementationParams>>

/** Several bound submitters, each of any form, of which only the gate is rendered. */
type AnyOf = {
    anyOf: readonly [AnyBound, ...AnyBound[]],
    submitter?: undefined,
    implementationParams?: undefined,
    authorizerData?: undefined,
}

type AnyBound = BoundSubmitters<Submitter<never, never>>

/** The submitter given, with the owner's values bound to it or given beside it. */
function submitterOf<Side, EntryRule extends Rule, ImplementationParams>(
    given: OwnerValues<EntryRule, ImplementationParams> & {
        submitter: BoundSubmitters<OwnSubmitter<Side, EntryRule, ImplementationParams>>
            | OwnSubmitter<Side, EntryRule, ImplementationParams>,
    },
) {
    const { submitter, implementationParams, authorizerData } = given
    return 'at' in submitter ? boundSubmitterOf(submitter) : { submitter, owner: { implementationParams, authorizerData } }
}

/**
 * The submitter at the place given, with the owner's values for it. `Form.boundSubmitters` and `Form.under`
 * are what make the place, each held to the owner's object by the compiler, which cannot follow a list of
 * keys through it here: this is the one place that is trusted.
 */
function boundSubmitterOf<Side, Owner>(
    bound: BoundSubmitters<Submitter<Side, Owner>>,
): { submitter: Submitter<Side, Owner>, owner: Owner } {
    const { at, implementationParams } = bound
    const submitter = at.reduce(valueAt, bound.submitters)
    if (!isSubmitter(submitter)) {
        throw new Error(`No submitter stands at ${at.join('.') || 'the top'} of the submitters bound, so the place `
            + 'was not made by Form.boundSubmitters and Form.under, or it leads to a group of submitters.')
    }
    const owner = { implementationParams, authorizerData: at.reduce(valueAt, bound.authorizerData) }
    const found = { submitter, owner }
    return found as { submitter: Submitter<Side, Owner>, owner: Owner }
}

function isSubmitter(found: unknown) {
    return ['Mount', 'Editable', 'Allowed'].every(part => typeof valueAt(found, part) === 'function')
}

function valueAt(group: unknown, key: string): unknown {
    return typeof group === 'object' && group !== null && key in group
        ? Reflect.getOwnPropertyDescriptor(group, key)?.value
        : undefined
}
