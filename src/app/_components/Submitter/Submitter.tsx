import { makeSubmitter, makeContractSubmitter } from '@/components/Submitter/makeSubmitter'
import { after } from '@/lib/capabilities/bound'
import type { ContractSubmitter, SubmitterData, WithCapability as WithCapabilityOf } from '@/components/Submitter/bound'
import type { BodyOf as BodyOfConfig } from '@/components/Submitter/makeSubmitter'
import type {
    ActionsOf,
    Bound,
    CallableEntry,
    Carrying,
    Flat,
    Invariant,
    PlainEntry,
    SubmitterWhat,
    UnboundOfBound,
    ValuesToBind,
    WhatOfBound,
} from '@/lib/capabilities/boundTypes'
import type { BoundValue } from '@/lib/capabilities/bound'

/**
 * A declared form, which `Form.Form` mounts and `Form.Editable` and `Form.Allowed` gate by. `Submitter.fromCapability`
 * declares one with its capability, and `Submitter.fromContract` one of an entry of a sub-contract, which
 * `Submitter.setCapability` gives an owner's client capability of that entry. `Submitter.bind` binds what is still to
 * bind of any submitter that has a capability, whichever made it: its params, implementation params and authorizer
 * data, in as many stages as there are places that know them. Each is a plain function over plain data, so a server
 * component may call `setCapability` and `bind` on a reference to an export of a client file. A component handed a
 * submitter given its capability already takes it as `Submitter.WithCapability<typeof FooSubmitter>`, and a helper of
 * a form's body as `Submitter.BodyOf<typeof fooConfig, FooProps>`.
 */
export const Submitter = {
    fromCapability: makeSubmitter,
    fromContract: makeContractSubmitter,
    setCapability,
    bind,
}

export namespace Submitter {
    export type BodyOf<Config, Props = never> = BodyOfConfig<Config, Props>
    export type WithCapability<Form> = WithCapabilityOf<Form>
}

/**
 * The submitter made from an entry of a sub-contract given the owner's client capability of that entry. It reads
 * neither, so it makes no component and may be called at any render, and a server component may give it a submitter
 * or a capability that is a reference to an export of a client file.
 */
function setCapability<
    Implementation,
    What,
    Capability extends BoundWhatever<NoInfer<Implementation>>,
>(
    submitter: ContractSubmitter<Implementation, What>,
    capability: Capability & CallableEntry<WhatOfBound<Capability>, ActionsOf<Capability>>,
): Bound<What, UnboundOf<Capability>> {
    return after(capability, { form: submitter })
}

/** Binds values to a submitter, or to one bound already: those still to bind, each once. */
function bind<X, Key extends string>(
    submitter: X & OfASubmitter<X>,
    values: ValuesToBind<UnboundOf<X>, Key>,
): Bound<WhatOf<X>, Flat<Omit<UnboundOf<X>, Key>>> {
    return after(submitter, { bind: values })
}

/** Refuses what is no submitter: client capabilities, which are bound with `ClientCapabilities.bind`. */
type OfASubmitter<X> = X extends SubmitterData
    ? unknown
    : X extends BoundValue
        ? WhatOfBound<X> extends PlainEntry<unknown, unknown, unknown>
            ? 'Not a submitter: a plain capability is given to Submitter.fromCapability'
            : WhatOfBound<X> extends SubmitterWhat<unknown, unknown>
                ? unknown
                : 'Client capabilities are bound with ClientCapabilities.bind, and given a form with Submitter.setCapability'
        : 'Not a submitter: one is made by Submitter.fromCapability, or Submitter.fromContract and setCapability'

type WhatOf<X> = X extends SubmitterData & Carrying<Invariant<infer What>, unknown> ? What : WhatOfBound<X>

type UnboundOf<X> = X extends SubmitterData & Carrying<unknown, Invariant<infer Unbound>> ? Unbound : UnboundOfBound<X>

/** A bound value of what it is, whatever is still to bind. */
type BoundWhatever<What> = BoundValue & Carrying<Invariant<What>, (value: never) => unknown>
