'use client'
import { texts } from './texts'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'

export const UpdateProfileImageSubmitter = Submitter.fromCapability(
    { capability: userCapabilities.updateProfileImage },
    ({ Field }) => <Field kind="file" name="imageFile" label={texts.chooseImage} accept="image/*" />,
)
