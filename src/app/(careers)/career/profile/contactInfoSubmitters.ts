'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: UpdateContactInfoSubmitter,
    Field: UpdateContactInfoField,
} = Form.Submitter({ capability: userCapabilities.updateProfile })
