import type { Submitter } from './NewSubmitter'
import type { ReactNode } from 'react'

declare const part: unique symbol

/**
 * The submitters an owner implemented, whole, with the owner's values, and where in them the part `Part`
 * stands: a group of submitters, or one. A page makes it with `Form.boundSubmitters`, a server component steps
 * down in it with `Form.under`, and a client component mounts the submitter it comes to with `Form.Form` or a
 * gate. It is plain data, so it crosses from a server component to a client one. It is made by those two and
 * never written by hand, since nothing checks one that is.
 */
export type BoundSubmitters<Part> = {
    readonly submitters: unknown,
    readonly at: readonly string[],
    readonly implementationParams: unknown,
    readonly authorizerData: unknown,
    readonly [part]?: Part,
}

/**
 * An owner's whole object of submitters bound with the owner's values: its implementation params, one value
 * for them all, and the data of each rule that needs data, grouped as the submitters are.
 */
export function boundSubmitters<Root>(
    root: Root,
    owner: OwnerValuesGiven & OwnerValuesOf<Root>,
): BoundSubmitters<Root> {
    const { implementationParams, authorizerData } = owner
    return { submitters: root, at: [], implementationParams, authorizerData }
}

/** The part under a key of the part given. It reads nothing of the owner's object, so a server component may call it. */
export function under<Part, Key extends keyof Part & string>(
    whole: BoundSubmitters<Part>,
    key: Key,
): BoundSubmitters<Part[Key]> {
    return {
        submitters: whole.submitters,
        at: [...whole.at, key],
        implementationParams: whole.implementationParams,
        authorizerData: whole.authorizerData,
    }
}

type OwnerValuesGiven = { implementationParams?: unknown, authorizerData?: unknown }

type OwnerValuesOf<Root> =
    & ([Exclude<ImplementationParamsOf<Root>, undefined>] extends [never]
        ? { implementationParams?: undefined }
        : { implementationParams: SameForAll<Exclude<ImplementationParamsOf<Root>, undefined>> })
    & (NeedsData<Root> extends true ? { authorizerData: RuleDataOf<Root> } : { authorizerData?: undefined })

/**
 * One value of implementation params is bound for the whole object, so submitters that take different ones
 * are refused together: each of an owner's implementations is bound as an object of its own.
 */
type SameForAll<ImplementationParams> = [Differs<ImplementationParams>] extends [false] ? ImplementationParams : never

type Differs<Params, All = Params> = Params extends unknown ? [All] extends [Params] ? false : true : never

type OwnerOf<Leaf> = Leaf extends { Mount: (props: { side: never, owner: infer Owner }) => ReactNode } ? Owner : never

type IsLeaf<Part> = Part extends Submitter<never, never> ? true : false

type ImplementationParamsOf<Part> = IsLeaf<Part> extends true
    ? OwnerOf<Part> extends { implementationParams?: infer ImplementationParams } ? ImplementationParams : never
    : { [Key in keyof Part]: ImplementationParamsOf<Part[Key]> }[keyof Part]

type LeafData<Leaf> = OwnerOf<Leaf> extends { authorizerData?: infer Data } ? Exclude<Data, undefined> : never

type NeedsData<Part> = IsLeaf<Part> extends true
    ? [keyof LeafData<Part>] extends [never] ? false : true
    : true extends { [Key in keyof Part]: NeedsData<Part[Key]> }[keyof Part] ? true : false

type RuleDataOf<Part> = IsLeaf<Part> extends true
    ? LeafData<Part>
    : { [Key in keyof Part as NeedsData<Part[Key]> extends true ? Key : never]: RuleDataOf<Part[Key]> }
