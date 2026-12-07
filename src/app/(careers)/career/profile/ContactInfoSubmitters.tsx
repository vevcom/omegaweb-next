'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/BoundForm'

export const UpdateContactInfoSubmitter = Form.Submitter({ capability: userCapabilities.updateProfile }, ({ Field }) => <>
    <Field kind="string" name="mobile" label="Mobilnummer" />
    <Field kind="string" name="allergies" label="Allergier og matpreferanser" />
</>)
