'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: EmailRegistrationSubmitter,
    Field: EmailRegistrationField,
    Result: EmailRegistrationResult,
    Step: EmailRegistrationStep,
} = Form.Submitter({ capability: userCapabilities.registerNewEmail })
