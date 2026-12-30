import type { CapabilitySubmitter, SubmitterData } from '@/components/Submitter/bound'
import type { BoundValue } from '@/lib/capabilities/bound'
import type { Bound, Carrying, StillToBind, SubmitterWhat } from '@/lib/capabilities/boundTypes'

/**
 * A submitter that `Form.Form` mounts: bound, or one made from a capability with nothing bound, of which `Side` is what
 * the tag takes beside it, and `Unbound` what is still to bind.
 */
export type Mountable<Side, Implementation, Unbound> =
    | Bound<SubmitterWhat<Side, Implementation>, Unbound>
    | CapabilitySubmitter<SubmitterWhat<Side, Implementation>, Unbound>

/** A submitter of any form, bound or not, whose authorizer data is bound, of which only a gate is rendered. */
export type Gated = (BoundValue | SubmitterData) & Carrying<
    (value: never) => SubmitterWhat<unknown, unknown>,
    (value: never) => { readonly [key: string]: unknown, readonly authorizerData?: never }
>

/** Refuses a submitter with something still to bind, and names what. */
export type NothingLeftToBind<Unbound> = [keyof Unbound] extends [never]
    ? unknown
    : StillToBind<keyof Unbound, 'Submitter.bind'>

/**
 * A gate decides only the authorizer, so it takes a submitter whose authorizer data is bound, with or without its
 * params.
 */
export type AuthorizerDataBound<Unbound> = 'authorizerData' extends keyof Unbound
    ? StillToBind<'authorizerData', 'Submitter.bind'>
    : unknown
