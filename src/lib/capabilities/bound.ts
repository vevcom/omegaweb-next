import type { Bound, EntryData, EntryParams, EntryResult } from './boundTypes'
import type { CallableCapability } from '@/hooks/capabilities/decidedCapability'
import type { AnyEntryAuthorizer } from '@/services/serviceContract'

/** A submitter or client capabilities, and the steps taken from there, in their order. */
export type BoundValue = { readonly of: unknown, readonly steps: readonly Step[] }

type Step =
    | { readonly under: string }
    | { readonly bind: BoundValues }
    | { readonly form: unknown }

/** The values bound, as the code that reads them sees them. */
export type BoundValues = {
    readonly params?: unknown,
    readonly implementationParams?: unknown,
    readonly authorizerData?: unknown,
}

/** The place at the top of a service's capabilities, which `ClientCapabilities.from` gives. */
export function atTheTop(capabilities: object): BoundValue {
    return { of: capabilities, steps: [] }
}

/**
 * A bound value, or what nothing is bound to yet, and one step more. It reads nothing of a reference, so a server
 * component may give it references to exports of client files.
 */
export function after(x: unknown, step: Step): BoundValue {
    return isBound(x) ? { of: x.of, steps: [...x.steps, step] } : { of: x, steps: [step] }
}

/** The capability a bound value stands for, for what decides its authorizer and never calls it. */
export function openedAuthorizer(given: BoundValue) {
    return walked<Opened<{ readonly authorizer: AnyEntryAuthorizer }>>(given, { withForm: false })
}

/** The capability of an entry a bound value stands for, for what calls it. */
export function openedEntry<What, Unbound, Actions>(given: Bound<What, Unbound, Actions>) {
    return walked<Opened<EntryCapability<What>>>(given, { withForm: false })
}

/**
 * What a bound value, or a submitter with nothing bound, stands for. The types were held to what each step binds, and
 * the compiler cannot follow the steps here, so this is the one place that is trusted. It is called by the openers
 * alone, each of which says the type.
 */
export function walked<Found>(given: BoundValue | { readonly form: unknown }, { withForm }: { withForm: boolean }): Found {
    const found = standingAt(given)
    if (!isCapability(found.capability) || (withForm && !isForm(found.form))) {
        throw new Error(`No ${withForm ? 'form' : 'capability'} stands at ${placeOf(given)} of what was bound, so the `
            + 'place was not made by ClientCapabilities and Submitter, or it leads to a group.')
    }
    return found as Found
}

/** Whether a value was made by `ClientCapabilities` or `Submitter`, by the keys every such value holds. */
export function isBound(value: unknown): value is BoundValue {
    return typeof value === 'object' && value !== null && 'of' in value && 'steps' in value && Array.isArray(value.steps)
}

/** What stands where a bound value leads, with the values bound for it. */
export type Opened<Capability> = { readonly capability: Capability, readonly owner: BoundValues }

type EntryCapability<What> =
    CallableCapability<EntryParams<What>, EntryData<What>, AnyEntryAuthorizer, unknown, EntryResult<What>>

type Standing = Opened<unknown> & { readonly form: unknown }

function standingAt(given: unknown): Standing {
    if (!isBound(given)) return ofSubmitter(given, {})
    const { of, steps } = inOneFile(given)
    const standing = steps.reduce(stepped, { capability: of, form: undefined, owner: {} })
    return standing.form !== undefined || isCapability(standing.capability)
        ? standing
        : ofSubmitter(standing.capability, standing.owner)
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

function ofSubmitter(submitter: unknown, owner: BoundValues): Standing {
    return { capability: valueAt(submitter, 'capability'), form: valueAt(submitter, 'form'), owner }
}

function withoutUndefined(values: BoundValues): BoundValues {
    return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined))
}

function placeOf(given: unknown) {
    const keys = isBound(given) ? inOneFile(given).steps.flatMap(step => ('under' in step ? [step.under] : [])) : []
    return keys.length > 0 ? keys.join('.') : 'the top'
}

function isForm(found: unknown) {
    return ['Mount', 'Editable', 'Allowed'].every(part => typeof valueAt(found, part) === 'function')
}

function isCapability(found: unknown) {
    return typeof found === 'object' && found !== null && 'authorizer' in found
}

function valueAt(group: unknown, key: string): unknown {
    return typeof group === 'object' && group !== null && key in group
        ? Reflect.getOwnPropertyDescriptor(group, key)?.value
        : undefined
}
