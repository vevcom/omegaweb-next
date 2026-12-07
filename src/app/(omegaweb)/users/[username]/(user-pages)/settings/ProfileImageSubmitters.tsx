'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/BoundForm'

export const UpdateProfileImageSubmitter = Form.Submitter(
    { capability: userCapabilities.updateProfileImage },
    ({ Field }) => <Field kind="file" name="imageFile" label="Velg bilde" accept="image/*" />,
)
