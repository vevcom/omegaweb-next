'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: UpdateProfileImageSubmitter,
    Field: UpdateProfileImageField,
    Allowed: UpdateProfileImageAllowed,
} = Form.Submitter({ capability: userCapabilities.updateProfileImage })
