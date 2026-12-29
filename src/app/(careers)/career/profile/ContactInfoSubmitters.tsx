'use client'
import { texts } from './texts'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'

export const UpdateContactInfoSubmitter = Submitter.fromCapability({
    capability: userCapabilities.updateProfile,
}, ({ Field }) => <>
    <Field kind="string" name="mobile" label={texts.mobile} />
    <Field kind="string" name="allergies" label={texts.allergies} />
</>)
