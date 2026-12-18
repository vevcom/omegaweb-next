import { defineKind } from './Kinds/kind'
import { kinds } from './Kinds/kinds'
import { useRow } from './rowContext'
import SaveStatus from './SaveStatus'
import Section from './Section'
import SubmitButton from './SubmitButton'
import { ShowLoading, ShowSucceeded, SubmitError, UnstyledSubmitButton } from './SubmitParts'
import { bind, implement, under } from './bound'
import { MountedAllowed, MountedEditable, MountedForm } from './Mounted'
import { makeSubmitter, makeSubSubmitter } from './Submitter'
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
 * The other parts are placed inside any form. `Form.kinds` is the table of kinds, which a form with kinds of its
 * own binds as `kinds: { ...Form.kinds, map }`, each made with `Form.defineKind.controlled` or
 * `Form.defineKind.uncontrolled`. `Form.useRow` is for a client component inside a row of a list.
 * `Form.SubmitButton` is the button of a form given `submitButton={false}`, placed in its body.
 * `Form.UnstyledSubmitButton` is such a button with no look of its own, beside which `Form.ShowLoading`,
 * `Form.ShowSucceeded` and `Form.SubmitError` place what the shared button shows of a submit.
 * `Form.Text` is text among the fields, with the room below it that a field keeps for its error.
 */
export const Form = {
    Submitter: makeSubmitter,
    SubSubmitter: makeSubSubmitter,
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
