import { defineKind } from './Kinds/kind'
import { kinds } from './Kinds/kinds'
import { useRow } from './rowContext'
import SaveStatus from './SaveStatus'
import Section from './Section'
import SubmitButton from './SubmitButton'
import {
    DeactivateIconSubmitButton,
    DeleteIconSubmitButton,
    SubmitError,
    UnlinkIconSubmitButton,
    UnstyledSubmitButton,
} from './SubmitParts'
import { MountedAllowed, MountedEditable, MountedForm } from './Mounted'
import Tab from './Tab'
import Text from './Text'

/**
 * The UI of a declared form, each part of which takes one submitter, made and bound with `Submitter`. `Form.Form`
 * mounts a submitter with nothing left to bind, and `Form.Editable` and `Form.Allowed` gate by one whose authorizer
 * data is bound.
 *
 * The other parts are placed inside any form. `Form.kinds` is the table of kinds, which a form with kinds of its
 * own binds as `kinds: { ...Form.kinds, map }`, each made with `Form.defineKind.controlled` or
 * `Form.defineKind.uncontrolled`. `Form.useRow` is for a client component inside a row of a list.
 * `Form.SubmitButton` is the button of a form given `submitButton={false}`, placed in its body.
 * `Form.UnstyledSubmitButton` is such a button with no look of its own, beside which `Form.SubmitError` places the
 * error the shared button shows.
 * `Form.IconSubmitButton` has the buttons that are one icon, each named for what it does and made from its icon in
 * `SubmitParts`, and `Form.SubmitError` is placed beside them too.
 * `Form.Text` is text among the fields, with the room below it that a field keeps for its error.
 */
export const Form = {
    Form: MountedForm,
    Editable: MountedEditable,
    Allowed: MountedAllowed,
    SaveStatus,
    SubmitButton,
    UnstyledSubmitButton,
    IconSubmitButton: {
        Delete: DeleteIconSubmitButton,
        Unlink: UnlinkIconSubmitButton,
        Deactivate: DeactivateIconSubmitButton,
    },
    SubmitError,
    Section,
    Tab,
    Text,
    kinds,
    defineKind,
    useRow,
}

export type { ControlledProps, UncontrolledProps } from './Kinds/kind'
