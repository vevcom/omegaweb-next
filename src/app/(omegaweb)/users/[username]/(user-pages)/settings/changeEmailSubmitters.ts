'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: ChangeEmailSubmitter,
    Field: ChangeEmailField,
    Result: ChangeEmailResult,
    Allowed: ChangeEmailAllowed,
} = Form.Submitter({ capability: userCapabilities.registerNewEmail })
