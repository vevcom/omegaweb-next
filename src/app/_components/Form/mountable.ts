import type { BoundValue } from '@/lib/capabilities/bound'
import type { Bound, Carrying, StillToBind, SubmitterWhat } from '@/lib/capabilities/boundTypes'

export type Mountable<Side, Implementation, Unbound> = Bound<SubmitterWhat<Side, Implementation>, Unbound>

export type Gated = BoundValue & Carrying<
    (value: never) => SubmitterWhat<unknown, unknown>,
    (value: never) => { readonly [key: string]: unknown, readonly authorizerData?: never }
>

export type NothingLeftToBind<Unbound> = [keyof Unbound] extends [never]
    ? unknown
    : StillToBind<keyof Unbound, 'Submitter.bind'>

/** A gate decides only the authorizer, so the params may be still to bind. */
export type AuthorizerDataBound<Unbound> = 'authorizerData' extends keyof Unbound
    ? StillToBind<'authorizerData', 'Submitter.bind'>
    : unknown
