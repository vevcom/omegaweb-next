'use client'
import { classCapabilities } from '@/capabilities/groups/classes/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: ChangeClassSubmitter,
    Field: ChangeClassField,
    Values: ChangeClassValues,
    Allowed: ChangeClassAllowed,
} = Form.Submitter({ capability: classCapabilities.changeClassOfUser })
