'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'

export const UpdateContactInfoSubmitter = Submitter.fromCapability({
    capability: userCapabilities.updateProfile,
}, ({ Field }) => <>
    <Field kind="string" name="mobile" label="Mobilnummer" />
    <Field kind="string" name="allergies" label="Allergier og matpreferanser" />
</>)
