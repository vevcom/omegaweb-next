'use client'
import { registrationKinds } from './RegistrationKinds'
import { Form } from '@/components/Form/Declared/Form'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const {
    Submitter: RegisterSubmitter,
    Field: RegisterField,
    Step: RegisterStep,
} = Form.Submitter({ capability: userCapabilities.register, kinds: registrationKinds })
