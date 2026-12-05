import { defineKind } from './Kinds/kind'
import { kinds } from './Kinds/kinds'
import { useRow } from './rowContext'
import SaveStatus from './SaveStatus'
import Section from './Section'
import SubmitButton from './SubmitButton'
import { ShowLoading, ShowSucceeded, SubmitError, UnstyledSubmitButton } from './SubmitParts'
import { MountedAllowed, MountedEditable, MountedForm } from './Mounted'
import { boundSubmitters, under } from './boundSubmitters'
import { makeSubmitter } from './Submitter'
import { makeSubSubmitter } from './SubSubmitter'
import Tab from './Tab'
import Text from './Text'
import type { BoundSubmitters as BoundSubmittersOf } from './boundSubmitters'
import type { BodyOf as BodyOfConfig } from './Submitter'
import type { ImplementedSubmitter as ImplementedSubmitterOf } from './SubSubmitter'
import type { AnySubContractEntry, Rule } from '@/services/serviceContract'

/**
 * The declared form. `Form.Submitter(config, body)` declares a form of a capability with its body, in a
 * `'use client'` file, and `Form.SubSubmitter(config, body)` one of an entry of a sub-contract, in the UI of a
 * sub-service, which an owner's `implement` turns into its submitter. A submitter is no component: `Form.Form`
 * mounts it, and `Form.Editable` and `Form.Allowed` are its gates. `Form.boundSubmitters` binds an owner's
 * object of submitters with its values, `Form.under` steps down in it, and a component asks for a part of it as
 * `Form.BoundSubmitters<Part>`. `Form.BodyOf<typeof config, Props>` is what a body is given, for its helpers.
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
    boundSubmitters,
    under,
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
    export type BoundSubmitters<Part> = BoundSubmittersOf<Part>
    export type ImplementedSubmitter<
        SubEntry extends AnySubContractEntry,
        EntryRule extends Rule,
        ImplementationParams,
        NavigateWith = never,
        Props = never,
    > = ImplementedSubmitterOf<SubEntry, EntryRule, ImplementationParams, NavigateWith, Props>
}
