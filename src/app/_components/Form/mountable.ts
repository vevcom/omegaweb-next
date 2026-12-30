import type { BoundValue } from '@/lib/capabilities/bound'
import type { Bound, Carrying, StillToBind, SubmitterWhat } from '@/lib/capabilities/boundTypes'

/** A submitter: what its tag takes beside it, the entry it is the form of, and what is still to bind. */
export type Mountable<Side, Implementation, Unbound> = Bound<SubmitterWhat<Side, Implementation>, Unbound>

/** A submitter of any form, whose authorizer data is bound. */
export type Gated = BoundValue & Carrying<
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
