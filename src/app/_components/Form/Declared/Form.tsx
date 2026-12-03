import { anyAllowed } from './EditMode'
import { defineKind } from './Kinds/kind'
import { kinds } from './Kinds/kinds'
import { useRow } from './rowContext'
import SaveStatus from './SaveStatus'
import Section from './Section'
import SubmitButton from './SubmitButton'
import { ShowLoading, ShowSucceeded, SubmitError, UnstyledSubmitButton } from './SubmitParts'
import { makeSubSubmitter } from './SubSubmitter'
import { makeSubmitter } from './Submitter'
import Tab from './Tab'
import Text from './Text'

/**
 * The declared form. `Form.Submitter` binds a capability in a `'use client'` file, and gives the
 * submitter and its field, which any component renders, also one on the server. The other parts
 * are placed inside any submitter. `Form.kinds` is the table of kinds, which a form with kinds of
 * its own binds as `kinds: { ...Form.kinds, map }`, each made with `Form.defineKind.controlled` or
 * `Form.defineKind.uncontrolled`. `Form.useRow` is for a client component inside a row of a list.
 * `Form.SubSubmitter` binds an entry of a sub-contract in the UI of a sub-service, and an owner
 * makes its submitter from it.
 * `Form.SubmitButton` is the button of a submitter given `submitButton={false}`, placed among its children.
 * `Form.UnstyledSubmitButton` is such a button with no look of its own, beside which `Form.ShowLoading`,
 * `Form.ShowSucceeded` and `Form.SubmitError` place what the shared button shows of a submit.
 * `Form.Text` is text among the fields, with the room below it that a field keeps for its error.
 * `Form.anyAllowed` joins the `Allowed`s of several submitters into one, shown to those any of them lets in.
 */
export const Form = {
    Submitter: makeSubmitter,
    SubSubmitter: makeSubSubmitter,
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
    anyAllowed,
}
