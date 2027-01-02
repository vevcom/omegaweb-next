import type { Bound, Carrying, EntryData, EntryParams, EntryResult, FormParts, SubmitterWhat } from './boundTypes'
import type { CallableCapability } from '@/hooks/capabilities/decidedCapability'
import type { AnyEntryAuthorizer } from '@/services/serviceContract'

/** A submitter or client capabilities, and the steps taken from there, in their order. */
export type BoundValue = { readonly of: unknown, readonly steps: readonly Step[] }

type Step =
    | { readonly under: string }
    | { readonly bind: BoundValues }
    | { readonly form: unknown }

export type BoundValues = {
    readonly params?: unknown,
    readonly implementationParams?: unknown,
    readonly authorizerData?: unknown,
}

const nothing: BoundValue = { of: undefined, steps: [] }

export function atTheTop(capabilities: object): BoundValue {
    return { of: capabilities, steps: [] }
}

/** One step more. It reads nothing of a reference, so a server file may give it one to a client file's export. */
export function after(x: unknown, step: Step): BoundValue {
    return isBound(x) ? { of: x.of, steps: [...x.steps, step] } : { of: x, steps: [step] }
}

/** For what decides an authorizer and never calls. */
export function openedAuthorizer(given: BoundValue) {
    return walked<Opened<Authorized>>(given, { withForm: false })
}

export function openedEntry<What, Unbound, Actions>(given: Bound<What, Unbound, Actions>) {
    return walked<Opened<EntryCapability<What>>>(given, { withForm: false })
}

export function openedForm<Side>(
    given: BoundValue & Carrying<(value: never) => SubmitterWhat<Side, unknown>, unknown>,
) {
    return walked<Opened<Authorized> & { readonly form: FormParts<Side, Authorized> }>(given, { withForm: true })
}

/**
 * What a bound value stands for, for the openers, each of which says the type. The compiler held each step to what it
 * binds and cannot follow them here, so this is the one place that is trusted.
 */
export function walked<Found>(given: unknown, { withForm }: { withForm: boolean }): Found {
    const found = standingAt(given)
    if (!isCapability(found.capability) || (withForm && !isForm(found.form))) {
        throw new Error(`No ${withForm ? 'form' : 'capability'} stands at ${placeOf(given)} of what was bound, so the `
            + 'place was not made by ClientCapabilities and Submitter, or it leads to a group.')
    }
    return found as Found
}

export function isBound(value: unknown): value is BoundValue {
    return typeof value === 'object' && value !== null && 'of' in value && 'steps' in value && Array.isArray(value.steps)
}

type Opened<Capability> = { readonly capability: Capability, readonly owner: BoundValues }

type Authorized = { readonly authorizer: AnyEntryAuthorizer }

type EntryCapability<What> =
    CallableCapability<EntryParams<What>, EntryData<What>, AnyEntryAuthorizer, unknown, EntryResult<What>>

type Standing = Opened<unknown> & { readonly form: unknown }

function standingAt(given: unknown): Standing {
    const { of, steps } = isBound(given) ? inOneFile(given) : nothing
    return steps.reduce(stepped, { capability: of, form: undefined, owner: {} })
}

/** A client file's steps, and then those a server file took from a reference to what they made. */
function inOneFile({ of, steps }: BoundValue): BoundValue {
    if (!isBound(of)) return { of, steps }
    const earlier = inOneFile(of)
    return { of: earlier.of, steps: [...earlier.steps, ...steps] }
}

function stepped({ capability, form, owner }: Standing, step: Step): Standing {
    if ('form' in step) return { capability, form: step.form, owner }
    if ('bind' in step) return { capability, form, owner: { ...owner, ...withoutUndefined(step.bind) } }
    const authorizerData = valueAt(owner.authorizerData, step.under)
    return { capability: valueAt(capability, step.under), form, owner: { ...owner, authorizerData } }
}

function withoutUndefined(values: BoundValues): BoundValues {
    return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined))
}

function placeOf(given: unknown) {
    const { steps } = isBound(given) ? inOneFile(given) : nothing
    const keys = steps.flatMap(step => ('under' in step ? [step.under] : []))
    return keys.length > 0 ? keys.join('.') : 'the top'
}

function isForm(found: unknown) {
    return typeof valueAt(found, 'Mount') === 'function'
}

function isCapability(found: unknown) {
    return typeof found === 'object' && found !== null && 'authorizer' in found
}

function valueAt(group: unknown, key: string): unknown {
    return typeof group === 'object' && group !== null && key in group
        ? Reflect.getOwnPropertyDescriptor(group, key)?.value
        : undefined
}
