import { makeSubmitter, makeContractSubmitter } from '@/components/Submitter/makeSubmitter'
import { after } from '@/lib/capabilities/bound'
import type { ContractSubmitter, WithCapability as WithCapabilityOf } from '@/components/Submitter/types'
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
 * A declared form, which `Form.Form` mounts and `Form.Editable` and `Form.Allowed` gate by. `fromCapability` declares one
 * with its capability, and `fromContract` one of a sub-contract's entry, which `setCapability` gives an owner's client
 * capability. `bind` binds params, implementation params and authorizer data, in as many stages as there are places that
 * know them. A server component may call `setCapability` and `bind` on a reference to an export of a client file.
 * A component takes a submitter that has its capability as `Submitter.WithCapability<typeof FooSubmitter>`, and a helper
 * of a form's body its input as `Submitter.BodyOf<typeof fooConfig, FooProps>`.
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

/** Makes no component, so it may be called at any render. */
function setCapability<
    Implementation,
    What,
    Capability extends BoundWithAnythingLeft<NoInfer<Implementation>>,
>(
    submitter: ContractSubmitter<Implementation, What>,
    capability: Capability & CallableEntry<WhatOfBound<Capability>, ActionsOf<Capability>>,
): Bound<What, UnboundOfBound<Capability>> {
    return after(capability, { form: submitter })
}

function bind<X, Key extends string>(
    submitter: X & OfASubmitter<X>,
    values: ValuesToBind<UnboundOfBound<X>, Key>,
): Bound<WhatOfBound<X>, Flat<Omit<UnboundOfBound<X>, Key>>> {
    return after(submitter, { bind: values })
}

type OfASubmitter<X> = X extends BoundValue
    ? WhatOfBound<X> extends PlainEntry<unknown, unknown, unknown>
        ? 'Not a submitter: a plain capability is given to Submitter.fromCapability'
        : WhatOfBound<X> extends SubmitterWhat<unknown, unknown>
            ? unknown
            : 'Client capabilities are bound with ClientCapabilities.bind, and given a form with Submitter.setCapability'
    : 'Not a submitter: one is made by Submitter.fromCapability, or Submitter.fromContract and setCapability'

type BoundWithAnythingLeft<What> = BoundValue & Carrying<Invariant<What>, (value: never) => unknown>
