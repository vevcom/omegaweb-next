import { defineKind } from './Kinds/kind'
import { kinds } from './Kinds/kinds'
import { useRow } from './rowContext'
import SaveStatus from './SaveStatus'
import Section from './Section'
import { makeSubSubmitter } from './SubSubmitter'
import { makeSubmitter } from './Submitter'
import Tab from './Tab'

/**
 * The declared form. `Form.Submitter` binds a capability in a `'use client'` file, and gives the
 * submitter and its field, which any component renders, also one on the server. The other parts
 * are placed inside any submitter. `Form.kinds` is the table of kinds, which a form with kinds of
 * its own binds as `kinds: { ...Form.kinds, map }`, each made with `Form.defineKind`. `Form.useRow`
 * is for a client component inside a row of a list. `Form.SubSubmitter` binds an entry of a
 * sub-contract in the UI of a sub-service, and an owner makes its submitter from it.
 */
export const Form = {
    Submitter: makeSubmitter,
    SubSubmitter: makeSubSubmitter,
    SaveStatus,
    Section,
    Tab,
    kinds,
    defineKind,
    useRow,
}
