'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const UpdateProfileImageSubmitter = Form.NewSubmitter(
    { capability: userCapabilities.updateProfileImage },
    ({ Field }) => <Field kind="file" name="imageFile" label="Velg bilde" accept="image/*" />,
)
