'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: CreateUserSubmitter,
    Field: CreateUserField,
    Allowed: CreateUserAllowed,
} = Form.Submitter({ capability: userCapabilities.create })
