import { defineKind } from './Kinds/kind'
import { kinds } from './Kinds/kinds'
import { useRow } from './rowContext'
import SaveStatus from './SaveStatus'
import Section from './Section'
import SubmitButton from './SubmitButton'
import { ShowLoading, ShowSucceeded, SubmitError, UnstyledSubmitButton } from './SubmitParts'
import { bind, implement, under } from './bound'
import { MountedAllowed, MountedEditable, MountedForm } from './BoundMounted'
import { makeBoundSubmitter, makeBoundSubSubmitter } from './BoundSubmitter'
import Tab from './Tab'
import Text from './Text'
import type {
    BoundCapabilities as BoundCapabilitiesOf,
    BoundCapability as BoundCapabilityOf,
    CalledPathOf,
    Implemented as ImplementedOf,
} from './bound'
import type { BodyOf as BodyOfConfig } from './Submitter'
import type { AnySubContractEntry } from '@/services/serviceContract'

/**
 * The declared form, bound before it is mounted. `Form.Submitter(config, body)` declares a plain form with its
 * capability, and `Form.SubSubmitter(config, body)` a form of an entry of a sub-contract, which
 * `Form.implement(form, capability)` gives an owner's bound capability. `Form.bind(x, values)` binds params,
 * implementation params and rule data to a submitter or to an owner's capabilities, in as many stages as there are
 * places that know them, and `Form.under` steps down in an owner's capabilities. `Form.Form` mounts a submitter with
 * nothing left to bind, and `Form.Editable` and `Form.Allowed` gate by one whose rule's data is bound. A sub-service's
 * component asks for `Form.BoundCapability<Entry>` or `Form.BoundCapabilities<SubContract>`, which name nothing of
 * the owner, and is handed a form implemented already as `Form.Implemented<typeof FooSubSubmitter>`.
 *
 * The other parts are those of `Form` of `./Form`, the same objects.
 */
export const Form = {
    Submitter: makeBoundSubmitter,
    SubSubmitter: makeBoundSubSubmitter,
    bind,
    under,
    implement,
    Form: MountedForm,
    Editable: MountedEditable,
    Allowed: MountedAllowed,
    SaveStatus,
    SubmitButton,
    UnstyledSubmitButton,
    ShowLoading,
    ShowSucceeded,
    SubmitError,
    Section,
    Tab,
    Text,
    kinds,
    defineKind,
    useRow,
}

export namespace Form {
    export type BodyOf<Config, Props = never> = BodyOfConfig<Config, Props>
    export type BoundCapability<Entry extends AnySubContractEntry> = BoundCapabilityOf<Entry>
    export type BoundCapabilities<
        SubContract,
        Called extends CalledPathOf<SubContract> = CalledPathOf<SubContract>,
    > = BoundCapabilitiesOf<SubContract, Called>
    export type Implemented<SubSubmitter> = ImplementedOf<SubSubmitter>
}
